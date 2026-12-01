import { redirect } from "next/navigation";
import Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/service";

interface StripeConfirmationRedirectProps {
  searchParams: Promise<{ session_id?: string }>;
}

export default async function StripeConfirmationRedirectPage({
  searchParams,
}: StripeConfirmationRedirectProps) {
  const { session_id: sessionId } = await searchParams;
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!sessionId || !stripeSecretKey) {
    redirect("/account/orders");
  }

  let orderId: string | undefined;
  let isPaid = false;

  try {
    const stripe = new Stripe(stripeSecretKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    orderId = session.metadata?.order_id;
    isPaid = session.payment_status === "paid";

    if (orderId && isPaid) {
      const supabase = createServiceClient();
      const { data: order } = await supabase
        .from("orders")
        .select("id, status, payment_status")
        .eq("id", orderId)
        .maybeSingle();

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
            note: "Online payment verified on Stripe Checkout return.",
          });
        }
      }
    }
  } catch {
    // Fall through to orders list if session lookup fails
  }

  if (orderId) {
    redirect(`/order-confirmation/${orderId}${isPaid ? "?paid=1" : ""}`);
  }

  redirect("/account/orders");
}