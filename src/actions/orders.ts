"use server";

import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { sendOrderConfirmationEmail } from "@/lib/email/resend";
import { createClient } from "@/lib/supabase/server";
import {
  addOrderNoteSchema,
  checkoutSchema,
  getAllowedNextStatuses,
  transitionOrderSchema,
  updatePaymentStatusSchema,
  type CheckoutFormValues,
} from "@/lib/validations/orders";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export interface OrderActionResult {
  success?: boolean;
  orderId?: string;
  checkoutUrl?: string;
  error?: string;
}

export interface BulkOrderTransitionResult {
  success?: boolean;
  updatedCount?: number;
  skippedCount?: number;
  error?: string;
}

export async function placeOrderAction(
  values: CheckoutFormValues
): Promise<OrderActionResult> {
  try {
    const parsed = checkoutSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error:
          parsed.error.issues[0]?.message ?? "Invalid checkout information.",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: "Please sign in before placing an order." };
    }

    const { data: orderId, error } = await supabase.rpc(
      "place_customer_order",
      {
        p_customer_name: parsed.data.customer_name,
        p_customer_email: parsed.data.customer_email,
        p_customer_phone: parsed.data.customer_phone,
        p_shipping_address: parsed.data.shipping_address,
        p_delivery_zone: parsed.data.delivery_zone,
        p_payment_method: parsed.data.payment_method,
        p_customer_note: parsed.data.customer_note,
        p_items: parsed.data.items,
        p_coupon_code: parsed.data.coupon_code || null,
      }
    );

    if (error) {
      return { error: error.message };
    }

    const createdOrderId = orderId as string;

    const { data: createdOrder } = await supabase
      .from("orders")
      .select(
        "order_number, customer_name, customer_email, shipping_address, payment_method, payment_status, subtotal, delivery_charge, total_amount, order_items(product_name, variant_name, quantity, line_total)"
      )
      .eq("id", createdOrderId)
      .maybeSingle();

    if (createdOrder) {
      void sendOrderConfirmationEmail({
        orderNumber: createdOrder.order_number,
        customerName: createdOrder.customer_name,
        customerEmail: createdOrder.customer_email,
        shippingAddress: createdOrder.shipping_address,
        paymentMethod: createdOrder.payment_method,
        paymentStatus: createdOrder.payment_status,
        subtotal: Number(createdOrder.subtotal),
        deliveryFee: Number(createdOrder.delivery_charge),
        totalAmount: Number(createdOrder.total_amount),
        items: (createdOrder.order_items ?? []).map((item) => ({
          productName: item.product_name,
          variantName: item.variant_name,
          quantity: item.quantity,
          totalPrice: Number(item.line_total),
        })),
      });
    }

    revalidatePath("/");
    revalidatePath("/account/orders");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/customers");
    revalidatePath("/admin/coupons");

    return { success: true, orderId: createdOrderId };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to place order.",
    };
  }
}

export async function createStripeCheckoutOrderAction(
  values: CheckoutFormValues
): Promise<OrderActionResult> {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey) {
      return {
        error:
          "Online card payment is not configured yet (missing STRIPE_SECRET_KEY). Please select Cash on Delivery (COD) to complete your order.",
      };
    }

    const parsed = checkoutSchema.safeParse({
      ...values,
      payment_method: "online",
    });

    if (!parsed.success) {
      return {
        error:
          parsed.error.issues[0]?.message ?? "Invalid checkout information.",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: "Please sign in before placing an order." };
    }

    const { data: orderId, error } = await supabase.rpc(
      "place_customer_order",
      {
        p_customer_name: parsed.data.customer_name,
        p_customer_email: parsed.data.customer_email,
        p_customer_phone: parsed.data.customer_phone,
        p_shipping_address: parsed.data.shipping_address,
        p_delivery_zone: parsed.data.delivery_zone,
        p_payment_method: "online",
        p_customer_note: parsed.data.customer_note,
        p_items: parsed.data.items,
        p_coupon_code: parsed.data.coupon_code || null,
      }
    );

    if (error || !orderId) {
      return { error: error?.message ?? "Could not initialize order." };
    }

    const createdOrderId = orderId as string;

    const { data: createdOrder, error: orderFetchError } = await supabase
      .from("orders")
      .select(
        "id, order_number, customer_email, discount_amount, coupon_code, delivery_charge, order_items(product_name, variant_name, quantity, unit_price)"
      )
      .eq("id", createdOrderId)
      .single();

    if (orderFetchError || !createdOrder) {
      return { error: "Created order could not be retrieved for payment." };
    }

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const stripe = new Stripe(stripeSecretKey);

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = (
      createdOrder.order_items ?? []
    ).map((item) => ({
      price_data: {
        currency: "bdt",
        product_data: {
          name: item.variant_name
            ? `${item.product_name} (${item.variant_name})`
            : item.product_name,
        },
        unit_amount: Math.round(Number(item.unit_price) * 100),
      },
      quantity: item.quantity,
    }));

    const deliveryCharge = Number(createdOrder.delivery_charge);
    if (deliveryCharge > 0) {
      lineItems.push({
        price_data: {
          currency: "bdt",
          product_data: {
            name: "Delivery Charge",
          },
          unit_amount: Math.round(deliveryCharge * 100),
        },
        quantity: 1,
      });
    }

    const discountAmount = Number(createdOrder.discount_amount ?? 0);
    let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;

    if (discountAmount > 0) {
      const stripeCoupon = await stripe.coupons.create({
        amount_off: Math.round(discountAmount * 100),
        currency: "bdt",
        duration: "once",
        name: createdOrder.coupon_code
          ? `Promo (${createdOrder.coupon_code})`
          : "Order Discount",
      });
      discounts = [{ coupon: stripeCoupon.id }];
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: createdOrder.customer_email,
      line_items: lineItems,
      ...(discounts ? { discounts } : {}),
      metadata: {
        order_id: createdOrder.id,
        order_number: createdOrder.order_number,
      },
      success_url: `${siteUrl}/order-confirmation/stripe?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/order-confirmation/${createdOrder.id}?payment=cancelled`,
    });

    if (!session.url) {
      return { error: "Stripe Checkout session did not return a redirect URL." };
    }

    revalidatePath("/");
    revalidatePath("/account/orders");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/coupons");

    return {
      success: true,
      orderId: createdOrder.id,
      checkoutUrl: session.url,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to create Stripe payment session.",
    };
  }
}

export async function transitionOrderStatusAction(
  orderId: string,
  nextStatus: OrderStatus,
  note: string
): Promise<OrderActionResult> {
  try {
    const actor = await requireSectionWriteAccess("orders");

    const parsed = transitionOrderSchema.safeParse({
      order_id: orderId,
      next_status: nextStatus,
      note,
    });

    if (!parsed.success) {
      return {
        error:
          parsed.error.issues[0]?.message ?? "Invalid status transition.",
      };
    }

    const supabase = await createClient();
    const { data: existingOrder, error: fetchError } = await supabase
      .from("orders")
      .select("order_number, status")
      .eq("id", parsed.data.order_id)
      .single();

    if (fetchError || !existingOrder) {
      return { error: "Order not found." };
    }

    const allowed = getAllowedNextStatuses(existingOrder.status as OrderStatus);
    if (!allowed.includes(parsed.data.next_status)) {
      return {
        error: `Cannot move order from "${existingOrder.status}" to "${parsed.data.next_status}".`,
      };
    }

    const { error } = await supabase.rpc("transition_order_status", {
      p_order_id: parsed.data.order_id,
      p_next_status: parsed.data.next_status,
      p_note: parsed.data.note,
    });

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "order.status_change",
      entityType: "order",
      entityId: parsed.data.order_id,
      entityLabel: existingOrder.order_number,
      summary: `Changed order ${existingOrder.order_number} from ${existingOrder.status} to ${parsed.data.next_status}`,
      oldValues: { status: existingOrder.status },
      newValues: {
        status: parsed.data.next_status,
        ...(parsed.data.note ? { note: parsed.data.note } : {}),
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/activity-log");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.order_id}`);
    revalidatePath(`/admin/orders/${parsed.data.order_id}/invoice`);
    revalidatePath("/account/orders");
    revalidatePath(`/account/orders/${parsed.data.order_id}`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/");

    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to update order status.",
    };
  }
}

export async function updateOrderPaymentStatusAction(
  orderId: string,
  paymentStatus: PaymentStatus
): Promise<OrderActionResult> {
  try {
    const actor = await requireSectionWriteAccess("orders");

    const parsed = updatePaymentStatusSchema.safeParse({
      order_id: orderId,
      payment_status: paymentStatus,
    });

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid payment status.",
      };
    }

    const supabase = await createClient();
    const { data: beforeOrder } = await supabase
      .from("orders")
      .select("order_number, payment_status")
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    const { error } = await supabase
      .from("orders")
      .update({ payment_status: parsed.data.payment_status })
      .eq("id", parsed.data.order_id);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "order.payment_change",
      entityType: "order",
      entityId: parsed.data.order_id,
      entityLabel: beforeOrder?.order_number ?? parsed.data.order_id,
      summary: `Updated payment status on ${beforeOrder?.order_number ?? parsed.data.order_id} to ${parsed.data.payment_status}`,
      oldValues: { payment_status: beforeOrder?.payment_status ?? null },
      newValues: { payment_status: parsed.data.payment_status },
    });

    revalidatePath("/admin/activity-log");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.order_id}`);
    revalidatePath(`/admin/orders/${parsed.data.order_id}/invoice`);
    revalidatePath("/account/orders");
    revalidatePath(`/account/orders/${parsed.data.order_id}`);

    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to update payment status.",
    };
  }
}

export async function addInternalOrderNoteAction(
  orderId: string,
  note: string
): Promise<OrderActionResult> {
  try {
    const profile = await requireSectionWriteAccess("orders");

    const parsed = addOrderNoteSchema.safeParse({
      order_id: orderId,
      note,
    });

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid internal note.",
      };
    }

    const supabase = await createClient();
    const { data: orderRow } = await supabase
      .from("orders")
      .select("order_number")
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    const { error } = await supabase.from("order_notes").insert({
      order_id: parsed.data.order_id,
      author_id: profile.id,
      note: parsed.data.note,
    });

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor: profile,
      actionType: "order.note_add",
      entityType: "order",
      entityId: parsed.data.order_id,
      entityLabel: orderRow?.order_number ?? parsed.data.order_id,
      summary: `Added internal note on ${orderRow?.order_number ?? parsed.data.order_id}`,
      newValues: { note: parsed.data.note },
    });

    revalidatePath("/admin/activity-log");
    revalidatePath(`/admin/orders/${parsed.data.order_id}`);

    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to add internal note.",
    };
  }
}

export async function bulkTransitionOrdersAction(
  orderIds: string[],
  nextStatus: OrderStatus,
  note = ""
): Promise<BulkOrderTransitionResult> {
  try {
    const actor = await requireSectionWriteAccess("orders");

    const uniqueIds = Array.from(new Set(orderIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { error: "Select at least one order first." };
    }

    const supabase = await createClient();
    const { data: ordersData, error: fetchError } = await supabase
      .from("orders")
      .select("id, order_number, status")
      .in("id", uniqueIds);

    if (fetchError || !ordersData) {
      return {
        error: fetchError?.message ?? "Could not load selected orders.",
      };
    }

    let updatedCount = 0;
    let skippedCount = 0;
    const updatedOrderNumbers: string[] = [];

    for (const order of ordersData) {
      const allowed = getAllowedNextStatuses(order.status as OrderStatus);
      if (!allowed.includes(nextStatus)) {
        skippedCount += 1;
        continue;
      }

      const { error: rpcError } = await supabase.rpc(
        "transition_order_status",
        {
          p_order_id: order.id,
          p_next_status: nextStatus,
          p_note: note.trim(),
        }
      );

      if (rpcError) {
        skippedCount += 1;
        continue;
      }

      updatedCount += 1;
      updatedOrderNumbers.push(order.order_number);
    }

    if (updatedCount === 0) {
      return {
        error: `None of the ${uniqueIds.length} selected orders can transition directly to "${nextStatus}".`,
      };
    }

    await logAdminActivity({
      actor,
      actionType: "order.bulk_status_change",
      entityType: "order",
      entityLabel: `${updatedCount} orders → ${nextStatus}`,
      summary: `Bulk updated ${updatedCount} order(s) to "${nextStatus}" (${updatedOrderNumbers.join(", ")})`,
      newValues: {
        next_status: nextStatus,
        updated_orders: updatedOrderNumbers,
        skipped_count: skippedCount,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/activity-log");
    revalidatePath("/admin/orders");
    revalidatePath("/account/orders");
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");

    return {
      success: true,
      updatedCount,
      skippedCount,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to run bulk order status update.",
    };
  }
}