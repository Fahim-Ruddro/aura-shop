import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Eye, Package, ShoppingBag } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserOrders } from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_STYLES,
} from "@/components/admin/orders/orders-table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AccountNav } from "@/components/storefront/account-nav";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "My Orders",
  description: "Track your Aura Shop orders and fulfillment progress.",
};

export default async function CustomerOrdersPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=/account/orders");
  }

  const [categories, orders] = await Promise.all([
    getActiveCategories(),
    getUserOrders(profile.id),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View order receipts, payment statuses, and live fulfillment
            timelines.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <div>
            <AccountNav />
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Package className="h-5 w-5 text-emerald-700" />
                  Order History ({orders.length})
                </CardTitle>
                <CardDescription>
                  Click any order to inspect line items and status updates.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed py-14 text-center">
                    <ShoppingBag className="mx-auto h-10 w-10 text-muted-foreground" />
                    <p className="mt-3 font-medium">No orders placed yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Explore our organic catalog and place your first order.
                    </p>
                    <Link
                      href="/search"
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "mt-5 bg-emerald-600 text-white hover:bg-emerald-700"
                      )}
                    >
                      Browse Products
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const totalUnits = (order.order_items ?? []).reduce(
                        (sum, item) => sum + item.quantity,
                        0
                      );

                      return (
                        <div
                          key={order.id}
                          className="flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/account/orders/${order.id}`}
                                className="font-mono text-sm font-bold text-emerald-700 hover:underline"
                              >
                                {order.order_number}
                              </Link>
                              <Badge
                                className={cn(
                                  "capitalize",
                                  ORDER_STATUS_STYLES[order.status]
                                )}
                              >
                                {order.status}
                              </Badge>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "capitalize",
                                  PAYMENT_STATUS_STYLES[order.payment_status]
                                )}
                              >
                                {order.payment_status}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Placed on{" "}
                              {new Date(order.created_at).toLocaleString(
                                "en-BD",
                                {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }
                              )}{" "}
                              • {totalUnits}{" "}
                              {totalUnits === 1 ? "item" : "items"} •{" "}
                              <span className="uppercase">
                                {order.payment_method}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-4 sm:justify-end">
                            <p className="text-base font-bold text-foreground">
                              {formatBDT(order.total_amount)}
                            </p>
                            <Link
                              href={`/account/orders/${order.id}`}
                              className={buttonVariants({
                                variant: "outline",
                                size: "sm",
                              })}
                            >
                              <Eye className="mr-1.5 h-3.5 w-3.5" />
                              Details
                            </Link>
                          </div>
                        </div>
                      );
                    })}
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