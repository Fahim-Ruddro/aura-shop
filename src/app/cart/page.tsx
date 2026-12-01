import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getActiveCategories } from "@/lib/data/products";
import { CartPageClient } from "@/components/storefront/cart-page-client";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Shopping Cart",
  description: "Review your selected organic groceries and proceed to checkout.",
};

export default async function CartPage() {
  const [profile, categories] = await Promise.all([
    getCurrentProfile(),
    getActiveCategories(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Adjust pack quantities or proceed to checkout with Cash on Delivery
            or Online Card payment.
          </p>
        </div>

        <CartPageClient />
      </main>

      <StorefrontFooter />
    </div>
  );
}