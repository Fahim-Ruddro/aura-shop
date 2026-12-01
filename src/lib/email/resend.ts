import { Resend } from "resend";
import { formatBDT } from "@/lib/format";

export interface OrderEmailLineItem {
  productName: string;
  variantName: string | null;
  quantity: number;
  totalPrice: number;
}

export interface SendOrderConfirmationInput {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  items: OrderEmailLineItem[];
}

export async function sendOrderConfirmationEmail(
  input: SendOrderConfirmationInput
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return;
  }

  const recipient =
    process.env.RESEND_TEST_TO_EMAIL?.trim() || input.customerEmail;
  if (!recipient) {
    return;
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Aura Shop <onboarding@resend.dev>";

  try {
    const resend = new Resend(apiKey);

    const itemLines = input.items
      .map(
        (item) =>
          `• ${item.productName}${item.variantName ? ` (${item.variantName})` : ""} × ${item.quantity} — ${formatBDT(item.totalPrice)}`
      )
      .join("\n");

    const textBody = [
      `Assalamu Alaikum ${input.customerName},`,
      ``,
      `Thank you for ordering from Aura Shop! Your order ${input.orderNumber} has been received.`,
      ``,
      `Order Summary:`,
      itemLines,
      ``,
      `Subtotal: ${formatBDT(input.subtotal)}`,
      `Delivery Fee: ${input.deliveryFee === 0 ? "Free" : formatBDT(input.deliveryFee)}`,
      `Total: ${formatBDT(input.totalAmount)}`,
      `Payment Method: ${input.paymentMethod.toUpperCase()} (${input.paymentStatus})`,
      `Shipping Address: ${input.shippingAddress}`,
      ``,
      `Warm regards,`,
      `Aura Shop Team`,
    ].join("\n");

    await resend.emails.send({
      from: fromAddress,
      to: recipient,
      subject: `Aura Shop Order Confirmed — ${input.orderNumber}`,
      text: textBody,
    });
  } catch (err) {
    console.warn(
      "[Resend] Non-blocking order confirmation email skipped:",
      err instanceof Error ? err.message : err
    );
  }
}