import { NextResponse, type NextRequest } from "next/server";
import Stripe from "stripe";
import { sendOrderConfirmationEmail } from "@/lib/email/resend";
import { createServiceClient } from "@/lib/supabase/service";

export async function POST(request: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSecretKey || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook keys are not configured." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const stripe = new Stripe(stripeSecretKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      {
        error: `Webhook signature verification failed: ${
          err instanceof Error ? err.message : "Invalid signature"
        }`,
      },
      { status: 400 }
    );
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.order_id;

    if (orderId && session.payment_status === "paid") {
      const supabase = createServiceClient();

      const { data: order } = await supabase
        .from("orders")
        .select(
          "id, order_number, status, payment_status, customer_name, customer_email, shipping_address, payment_method, subtotal, delivery_charge, total_amount, order_items(product_name, variant_name, quantity, line_total)"
        )
        .eq("id", orderId)
        .maybeSingle();

      // Idempotent guard: only update if not already marked paid
      if (order && order.payment_status !== "paid") {
        const nextStatus =
          order.status === "pending" ? "confirmed" : order.status;

        await supabase
          .from("orders")
          .update({
            payment_status: "paid",
            stripe_session_id: session.id,
            status: nextStatus,
          })
          .eq("id", order.id);

        if (order.status === "pending") {
          await supabase.from("order_status_history").insert({
            order_id: order.id,
            from_status: "pending",
            to_status: "confirmed",
            note: "Online payment confirmed via Stripe Checkout.",
          });
        }

        void sendOrderConfirmationEmail({
          orderNumber: order.order_number,
          customerName: order.customer_name,
          customerEmail: order.customer_email,
          shippingAddress: order.shipping_address,
          paymentMethod: order.payment_method,
          paymentStatus: "paid",
          subtotal: Number(order.subtotal),
          deliveryFee: Number(order.delivery_charge),
          totalAmount: Number(order.total_amount),
          items: (order.order_items ?? []).map((item) => ({
            productName: item.product_name,
            variantName: item.variant_name,
            quantity: item.quantity,
            totalPrice: Number(item.line_total),
          })),
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}