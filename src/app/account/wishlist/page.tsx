import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserWishlist } from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { AccountNav } from "@/components/storefront/account-nav";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";
import { WishlistGrid } from "@/components/storefront/wishlist-grid";

export const metadata: Metadata = {
  title: "My Wishlist",
};

export default async function WishlistPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/account/wishlist");
  }

  const [categories, wishlistItems] = await Promise.all([
    getActiveCategories(),
    getUserWishlist(profile.id),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            My Wishlist
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved organic favorites ready to add to your cart anytime.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <div>
            <AccountNav />
          </div>

          <div>
            <WishlistGrid items={wishlistItems} />
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}