import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Heart, MapPin, Package } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import {
  getUserOrders,
  getUserSavedAddresses,
  getUserWishlist,
} from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_STYLES,
} from "@/components/admin/orders/orders-table";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AccountNav } from "@/components/storefront/account-nav";
import { AccountProfileForm } from "@/components/storefront/account-profile-form";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your Aura Shop profile, orders, addresses, and wishlist.",
};

export default async function AccountOverviewPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/account");
  }

  const [categories, orders, addresses, wishlist] = await Promise.all([
    getActiveCategories(),
    getUserOrders(profile.id),
    getUserSavedAddresses(profile.id),
    getUserWishlist(profile.id),
  ]);

  const recentOrders = orders.slice(0, 3);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {profile.full_name || "Customer"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your personal profile, track orders, and update delivery
            addresses.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <div>
            <AccountNav />
          </div>

          <div className="space-y-6">
            {/* Quick Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Link
                href="/account/orders"
                className="rounded-xl border bg-card p-5 transition-colors hover:border-emerald-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Total Orders
                  </span>
                  <Package className="h-4 w-4 text-emerald-700" />
                </div>
                <p className="mt-2 text-2xl font-bold">{orders.length}</p>
              </Link>

              <Link
                href="/account/addresses"
                className="rounded-xl border bg-card p-5 transition-colors hover:border-emerald-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Saved Addresses
                  </span>
                  <MapPin className="h-4 w-4 text-emerald-700" />
                </div>
                <p className="mt-2 text-2xl font-bold">{addresses.length}</p>
              </Link>

              <Link
                href="/account/wishlist"
                className="rounded-xl border bg-card p-5 transition-colors hover:border-emerald-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Wishlist Items
                  </span>
                  <Heart className="h-4 w-4 text-rose-600" />
                </div>
                <p className="mt-2 text-2xl font-bold">{wishlist.length}</p>
              </Link>
            </div>

            {/* Profile Editor */}
            <AccountProfileForm profile={profile} />

            {/* Recent Orders Snapshot */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Recent Orders</CardTitle>
                  <CardDescription>
                    Your latest organic grocery deliveries.
                  </CardDescription>
                </div>
                {orders.length > 0 && (
                  <Link
                    href="/account/orders"
                    className="inline-flex items-center text-xs font-medium text-emerald-700 hover:underline"
                  >
                    View all ({orders.length})
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {recentOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    You haven&apos;t placed any orders yet.{" "}
                    <Link
                      href="/search"
                      className="font-medium text-emerald-700 underline"
                    >
                      Start shopping
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="space-y-3">
                    {recentOrders.map((order) => (
                      <Link
                        key={order.id}
                        href={`/account/orders/${order.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 transition-colors hover:bg-muted/30"
                      >
                        <div>
                          <p className="font-mono text-xs font-semibold text-emerald-700">
                            {order.order_number}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(order.created_at).toLocaleDateString(
                              "en-BD",
                              { dateStyle: "medium" }
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              "capitalize",
                              PAYMENT_STATUS_STYLES[order.payment_status]
                            )}
                          >
                            {order.payment_status}
                          </Badge>
                          <Badge
                            className={cn(
                              "capitalize",
                              ORDER_STATUS_STYLES[order.status]
                            )}
                          >
                            {order.status}
                          </Badge>
                          <span className="ml-2 text-sm font-bold">
                            {formatBDT(order.total_amount)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}