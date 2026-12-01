import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserSavedAddresses } from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { AccountNav } from "@/components/storefront/account-nav";
import { AddressesManager } from "@/components/storefront/addresses-manager";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Saved Addresses",
};

export default async function SavedAddressesPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/account/addresses");
  }

  const [categories, addresses] = await Promise.all([
    getActiveCategories(),
    getUserSavedAddresses(profile.id),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Saved Addresses
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your home, office, and family delivery addresses across
            Bangladesh.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <div>
            <AccountNav />
          </div>

          <div>
            <AddressesManager profile={profile} addresses={addresses} />
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}