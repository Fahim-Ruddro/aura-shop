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
      await supabase.rpc("complete_stripe_checkout_order", {
        p_order_id: orderId,
        p_stripe_session_id: session.id,
        p_note: "Online payment verified on Stripe Checkout return.",
      });
    }
  } catch {
    // Fall through to orders list if session lookup fails
  }

  if (orderId) {
    redirect(`/order-confirmation/${orderId}${isPaid ? "?paid=1" : ""}`);
  }

  redirect("/account/orders");
}