import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserSavedAddresses } from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { getDeliveryFeeConfig } from "@/lib/data/settings";
import { CheckoutClient } from "@/components/storefront/checkout-client";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Complete your Aura Shop order with Cash on Delivery or Stripe online payment.",
};

export default async function CheckoutPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/checkout");
  }

  const [categories, savedAddresses, deliveryConfig] = await Promise.all([
    getActiveCategories(),
    getUserSavedAddresses(profile.id),
    getDeliveryFeeConfig(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Confirm your shipping address, delivery zone, promo code, and payment method.
          </p>
        </div>

        <CheckoutClient
          profile={profile}
          savedAddresses={savedAddresses}
          deliveryConfig={deliveryConfig}
        />
      </main>

      <StorefrontFooter />
    </div>
  );
}
