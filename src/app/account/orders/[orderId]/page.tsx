import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, MapPin, Package } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserOrderDetails } from "@/lib/data/customer";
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
import { Separator } from "@/components/ui/separator";
import { AccountNav } from "@/components/storefront/account-nav";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Order Details",
};

interface CustomerOrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

export default async function CustomerOrderDetailPage({
  params,
}: CustomerOrderDetailPageProps) {
  const { orderId } = await params;
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect(`/login?next=/account/orders/${orderId}`);
  }

  const [categories, order] = await Promise.all([
    getActiveCategories(),
    getUserOrderDetails(profile.id, orderId),
  ]);

  if (!order) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/account/orders"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "-ml-2 mb-1 text-muted-foreground"
              )}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to My Orders
            </Link>
            <h1 className="font-mono text-2xl font-bold tracking-tight">
              {order.order_number}
            </h1>
            <p className="text-xs text-muted-foreground">
              Placed on{" "}
              {new Date(order.created_at).toLocaleString("en-BD", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="outline" className="uppercase">
              {order.payment_method}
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
            <Badge
              className={cn("capitalize", ORDER_STATUS_STYLES[order.status])}
            >
              {order.status}
            </Badge>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <div>
            <AccountNav />
          </div>

          <div className="space-y-6">
            {/* Items & Pricing Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Package className="h-5 w-5 text-emerald-700" />
                  Items Ordered
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {order.order_items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {item.product_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.variant_name ? `${item.variant_name} • ` : ""}
                          SKU: {item.sku} • {formatBDT(item.unit_price)} ×{" "}
                          {item.quantity}
                        </p>
                      </div>
                      <span className="font-semibold">
                        {formatBDT(item.line_total)}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator />

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatBDT(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery Fee</span>
                    <span>
                      {Number(order.delivery_charge) === 0
                        ? "Free (৳0)"
                        : formatBDT(order.delivery_charge)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-base font-bold">
                    <span>Total Amount</span>
                    <span className="text-emerald-700">
                      {formatBDT(order.total_amount)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Shipping Destination & Fulfillment Timeline */}
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    Delivery Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="font-semibold">{order.customer_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {order.customer_phone} • {order.customer_email}
                  </p>
                  <p className="pt-1 text-xs leading-relaxed text-foreground">
                    {order.shipping_address}
                  </p>
                  <p className="text-xs capitalize text-muted-foreground">
                    Zone: {order.delivery_zone.replace("_", " ")}
                  </p>
                  {order.customer_note && (
                    <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
                      Note: {order.customer_note}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Clock className="h-4 w-4 text-emerald-700" />
                    Fulfillment Timeline
                  </CardTitle>
                  <CardDescription>
                    Status updates for your parcel.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {order.order_status_history.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>
                        Order received ({order.status}) on{" "}
                        {new Date(order.created_at).toLocaleString("en-BD", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                  ) : (
                    <ol className="relative space-y-4 border-l border-emerald-200 pl-4">
                      {order.order_status_history.map((entry) => (
                        <li key={entry.id} className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Badge
                              className={cn(
                                "capitalize text-[11px]",
                                ORDER_STATUS_STYLES[entry.to_status]
                              )}
                            >
                              {entry.to_status}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {new Date(entry.created_at).toLocaleString(
                                "en-BD",
                                {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }
                              )}
                            </span>
                          </div>
                          {entry.note && (
                            <p className="text-xs text-muted-foreground">
                              {entry.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}