import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Package,
  ShoppingBag,
} from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { getUserOrderDetails } from "@/lib/data/customer";
import { getActiveCategories } from "@/lib/data/products";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ClearCartOnSuccess } from "@/components/storefront/clear-cart-on-success";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Order Confirmation",
};

interface OrderConfirmationPageProps {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ paid?: string; payment?: string }>;
}

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: OrderConfirmationPageProps) {
  const [{ orderId }, query] = await Promise.all([params, searchParams]);
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect(`/login?next=/order-confirmation/${orderId}`);
  }

  const [categories, order] = await Promise.all([
    getActiveCategories(),
    getUserOrderDetails(profile.id, orderId),
  ]);

  if (!order) {
    notFound();
  }

  const paymentCancelled = query.payment === "cancelled";
  const shouldClearCart =
    order.payment_method === "cod" ||
    order.payment_status === "paid" ||
    query.paid === "1";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ClearCartOnSuccess shouldClear={shouldClearCart} />
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        {paymentCancelled && order.payment_status !== "paid" ? (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Online Payment Cancelled — Order Saved as Unpaid
              </p>
              <p className="mt-1 text-xs">
                Your order <strong>{order.order_number}</strong> was created
                with unpaid status. You can review its details in your order
                history or contact Aura Shop support.
              </p>
            </div>
          </div>
        ) : (
          <div className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Thank You! Your Order Is Confirmed.
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Order Number:{" "}
              <span className="font-mono font-semibold text-foreground">
                {order.order_number}
              </span>
            </p>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Order Summary</CardTitle>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {order.order_number} • Placed on{" "}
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
                className={cn(
                  "capitalize",
                  order.payment_status === "paid"
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-100 text-amber-900"
                )}
              >
                {order.payment_status}
              </Badge>
              <Badge variant="secondary" className="capitalize">
                {order.status}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Items */}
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
                      {formatBDT(item.unit_price)} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {formatBDT(item.line_total)}
                  </span>
                </div>
              ))}
            </div>

            <Separator />

            {/* Totals */}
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

            <Separator />

            {/* Delivery Info */}
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recipient
                </p>
                <p className="mt-1 font-medium">{order.customer_name}</p>
                <p className="text-xs text-muted-foreground">
                  {order.customer_phone}
                </p>
                <p className="text-xs text-muted-foreground">
                  {order.customer_email}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Shipping Address
                </p>
                <p className="mt-1 text-xs leading-relaxed text-foreground">
                  {order.shipping_address}
                </p>
                <p className="mt-1 text-xs capitalize text-muted-foreground">
                  Zone: {order.delivery_zone.replace("_", " ")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={`/account/orders/${order.id}`}
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                <Package className="mr-1.5 h-4 w-4" />
                Track Order Details
              </Link>
              <Link
                href="/search"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ShoppingBag className="mr-1.5 h-4 w-4" />
                Continue Shopping
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>

      <StorefrontFooter />
    </div>
  );
}