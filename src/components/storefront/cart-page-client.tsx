"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/context/cart-context";
import { SHOP_CONFIG } from "@/lib/config";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export function CartPageClient() {
  const {
    items,
    itemCount,
    subtotal,
    isLoading,
    isSyncing,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-xl border bg-card p-12">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
        <span className="text-sm text-muted-foreground">
          Loading your shopping cart...
        </span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground/70" />
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Your shopping cart is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Explore our Sundarbans raw honey, cold-pressed oils, aromatic rice,
          and organic pantry staples.
        </p>
        <Link
          href="/search"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          )}
        >
          Browse Organic Catalog
        </Link>
      </div>
    );
  }

  const freeThreshold = SHOP_CONFIG.delivery.freeDeliveryThreshold;
  const amountRemainingForFreeDelivery = Math.max(0, freeThreshold - subtotal);
  const qualifiesForFreeDelivery = subtotal >= freeThreshold;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      {/* Left: Cart Items List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
            {isSyncing && (
              <span className="ml-2 text-xs text-emerald-700">
                • Syncing...
              </span>
            )}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              void clearCart();
              toast.success("Cart cleared.");
            }}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Clear Cart
          </Button>
        </div>

        {/* Free Delivery Progress Banner */}
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950">
          <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
          {qualifiesForFreeDelivery ? (
            <span>
              <strong>Congratulations!</strong> Your order qualifies for{" "}
              <strong>FREE delivery</strong> anywhere in Bangladesh.
            </span>
          ) : (
            <span>
              Add{" "}
              <strong>{formatBDT(amountRemainingForFreeDelivery)}</strong> more
              to unlock <strong>FREE delivery</strong> (orders over{" "}
              {formatBDT(freeThreshold)}).
            </span>
          )}
        </div>

        <div className="space-y-3">
          {items.map((item) => {
            const lineTotal = item.unitPrice * item.quantity;
            const atMaxStock = item.quantity >= item.maxStock;

            return (
              <div
                key={item.key}
                className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center"
              >
                {/* Thumbnail */}
                <Link
                  href={`/products/${item.productSlug}`}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border bg-muted/40"
                >
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Package className="h-7 w-7 text-emerald-700/40" />
                    </div>
                  )}
                </Link>

                {/* Item Title, Variant & Unit Price */}
                <div className="flex-1 space-y-1">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="font-semibold text-foreground hover:text-emerald-700"
                  >
                    {item.productName}
                  </Link>
                  {item.variantName && (
                    <p className="text-xs text-muted-foreground">
                      Pack Size: {item.variantName}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Unit price: {formatBDT(item.unitPrice)}</span>
                    {atMaxStock && (
                      <Badge
                        variant="secondary"
                        className="bg-amber-100 text-[11px] text-amber-900"
                      >
                        Max available ({item.maxStock})
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Quantity Stepper & Line Total */}
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="flex items-center rounded-lg border bg-background">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        if (item.quantity <= 1) {
                          void removeItem(item.key);
                          toast.success(`Removed ${item.productName}`);
                        } else {
                          void updateQuantity(item.key, item.quantity - 1);
                        }
                      }}
                      aria-label={`Decrease quantity of ${item.productName}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-9 text-center text-sm font-semibold">
                      {item.quantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={atMaxStock}
                      onClick={() =>
                        void updateQuantity(item.key, item.quantity + 1)
                      }
                      aria-label={`Increase quantity of ${item.productName}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="min-w-24 text-right">
                    <p className="font-bold text-foreground">
                      {formatBDT(lineTotal)}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      void removeItem(item.key);
                      toast.success(`Removed ${item.productName}`);
                    }}
                    aria-label={`Remove ${item.productName} from cart`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Order Summary Card */}
      <div>
        <Card className="sticky top-24">
          <CardHeader>
            <CardTitle className="text-lg">Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
              </span>
              <span className="font-semibold">{formatBDT(subtotal)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery Fee</span>
              <span className="font-medium text-foreground">
                {qualifiesForFreeDelivery
                  ? "Free (৳0)"
                  : "৳60 Dhaka / ৳120 Outside"}
              </span>
            </div>

            <Separator />

            <div className="flex justify-between text-base font-bold">
              <span>Estimated Total</span>
              <span className="text-emerald-700">
                {formatBDT(
                  subtotal +
                    (qualifiesForFreeDelivery
                      ? 0
                      : SHOP_CONFIG.delivery.insideDhakaFee)
                )}
              </span>
            </div>
            {!qualifiesForFreeDelivery && (
              <p className="text-[11px] text-muted-foreground">
                * Includes Inside Dhaka delivery estimate (৳60). Final delivery
                fee updates at checkout based on your delivery zone.
              </p>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-2.5">
            <Link
              href="/checkout"
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              Proceed to Checkout
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              href="/search"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full"
              )}
            >
              Continue Shopping
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}