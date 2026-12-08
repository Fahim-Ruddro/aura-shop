"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  ShoppingBag,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createSavedAddressAction } from "@/actions/addresses";
import { validateCheckoutCouponAction } from "@/actions/coupons";
import {
  createStripeCheckoutOrderAction,
  placeOrderAction,
} from "@/actions/orders";
import { useCart } from "@/context/cart-context";
import { calculateCartSubtotal } from "@/lib/cart-reducer";
import {
  calculateDeliveryFee,
  SHOP_CONFIG,
  type DeliveryFeeConfig,
} from "@/lib/config";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DeliveryZone, Profile, SavedAddress } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

interface CheckoutClientProps {
  profile: Profile;
  savedAddresses: SavedAddress[];
  deliveryConfig?: DeliveryFeeConfig;
}

export function CheckoutClient({
  profile,
  savedAddresses,
  deliveryConfig = SHOP_CONFIG.delivery,
}: CheckoutClientProps) {
  const router = useRouter();
  const { items, isLoading, clearCart } = useCart();
  const [isPending, startTransition] = useTransition();

  const defaultAddr =
    savedAddresses.find((addr) => addr.is_default) ?? savedAddresses[0] ?? null;

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddr?.id ?? "new"
  );
  const [customerName, setCustomerName] = useState(
    defaultAddr?.full_name || profile.full_name || ""
  );
  const [customerEmail, setCustomerEmail] = useState(profile.email || "");
  const [customerPhone, setCustomerPhone] = useState(
    defaultAddr?.phone || profile.phone || ""
  );
  const [deliveryCity, setDeliveryCity] = useState(
    defaultAddr?.city || "Dhaka"
  );
  const [deliveryArea, setDeliveryArea] = useState(
    defaultAddr?.area || "Dhanmondi"
  );
  const [addressLine, setAddressLine] = useState(
    defaultAddr?.address_line || ""
  );
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>(
    defaultAddr?.delivery_zone || "inside_dhaka"
  );
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online">("cod");
  const [customerNote, setCustomerNote] = useState("");
  const [saveNewAddress, setSaveNewAddress] = useState(
    savedAddresses.length === 0
  );

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isCheckingCoupon, setIsCheckingCoupon] = useState(false);

  function handleSelectSavedAddress(addr: SavedAddress) {
    setSelectedAddressId(addr.id);
    setCustomerName(addr.full_name);
    setCustomerPhone(addr.phone);
    setDeliveryCity(addr.city);
    setDeliveryArea(addr.area);
    setAddressLine(addr.address_line);
    setDeliveryZone(addr.delivery_zone);
    setSaveNewAddress(false);
  }

  function handleUseNewAddress() {
    setSelectedAddressId("new");
    setAddressLine("");
  }

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-xl border bg-card p-12">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
        <span className="text-sm text-muted-foreground">
          Preparing checkout...
        </span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground/70" />
        <h2 className="mt-4 text-xl font-semibold">Your cart is empty</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Add items to your shopping cart before proceeding to checkout.
        </p>
        <Link
          href="/search"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          )}
        >
          Shop Products
        </Link>
      </div>
    );
  }

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = calculateCartSubtotal(items);
  const discountAmount = appliedCoupon
    ? Math.min(appliedCoupon.discountAmount, subtotal)
    : 0;
  const netSubtotal = Math.max(subtotal - discountAmount, 0);
  const deliveryFee = calculateDeliveryFee(
    netSubtotal,
    deliveryZone,
    deliveryConfig
  );
  const totalPayable = netSubtotal + deliveryFee;

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError("Enter a promo code first.");
      return;
    }

    setIsCheckingCoupon(true);
    setCouponError(null);

    const res = await validateCheckoutCouponAction(code, subtotal);
    setIsCheckingCoupon(false);

    if (!res.valid || !res.code) {
      setAppliedCoupon(null);
      setCouponError(res.error ?? "Invalid coupon code.");
      return;
    }

    setAppliedCoupon({
      code: res.code,
      discountAmount: res.discountAmount ?? 0,
    });
    setCouponInput(res.code);
    toast.success(`Coupon ${res.code} applied!`);
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const formattedShippingAddress = [
      addressLine.trim(),
      deliveryArea.trim(),
      deliveryCity.trim(),
    ]
      .filter(Boolean)
      .join(", ");

    const payload = {
      customer_name: customerName.trim(),
      customer_email: customerEmail.trim(),
      customer_phone: customerPhone.trim(),
      shipping_address: formattedShippingAddress,
      delivery_city: deliveryCity.trim() || "Dhaka",
      delivery_area: deliveryArea.trim() || "Dhanmondi",
      delivery_zone: deliveryZone,
      payment_method: paymentMethod,
      coupon_code: appliedCoupon?.code ?? null,
      customer_note: customerNote.trim(),
      items: items.map((item) => ({
        product_id: item.productId,
        variant_id: item.variantId,
        quantity: item.quantity,
      })),
    };

    startTransition(async () => {
      if (selectedAddressId === "new" && saveNewAddress) {
        await createSavedAddressAction({
          label: savedAddresses.length === 0 ? "Home" : "Delivery",
          full_name: customerName.trim(),
          phone: customerPhone.trim(),
          address_line: addressLine.trim(),
          city: deliveryCity.trim() || "Dhaka",
          area: deliveryArea.trim() || "Dhanmondi",
          delivery_zone: deliveryZone,
          is_default: savedAddresses.length === 0,
        });
      }

      if (paymentMethod === "online") {
        const result = await createStripeCheckoutOrderAction(payload);
        if (result.error || !result.checkoutUrl) {
          toast.error(
            result.error ?? "Could not initialize Stripe payment session."
          );
          return;
        }
        window.location.href = result.checkoutUrl;
        return;
      }

      const result = await placeOrderAction(payload);
      if (result.error || !result.orderId) {
        toast.error(result.error ?? "Failed to place order.");
        return;
      }

      await clearCart();
      toast.success("Order placed successfully!");
      router.push(`/order-confirmation/${result.orderId}`);
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-8 lg:grid-cols-[1fr_400px]"
    >
      {/* Left: Delivery & Payment Details */}
      <div className="space-y-6">
        {savedAddresses.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4 text-emerald-700" />
                Saved Delivery Addresses
              </CardTitle>
              <CardDescription>
                Choose a saved address or enter a new shipping destination.
              </CardDescription>
            </CardHeader>
            <CardContent
              role="group"
              aria-label="Saved delivery addresses"
              className="grid gap-3 sm:grid-cols-2"
            >
              {savedAddresses.map((addr) => {
                const isSelected = selectedAddressId === addr.id;
                return (
                  <button
                    key={addr.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSavedAddress(addr)}
                    className={cn(
                      "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                        : "hover:border-emerald-300"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                        {addr.label}
                      </span>
                      {addr.is_default && (
                        <Badge variant="secondary" className="text-[10px]">
                          Default
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {addr.full_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {addr.phone}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {addr.address_line}, {addr.area}, {addr.city}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={selectedAddressId === "new"}
                onClick={handleUseNewAddress}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl border border-dashed p-3.5 text-center text-xs font-medium transition-all",
                  selectedAddressId === "new"
                    ? "border-emerald-600 bg-emerald-50/60 text-emerald-800"
                    : "text-muted-foreground hover:border-emerald-300 hover:text-foreground"
                )}
              >
                + Deliver to a New Address
              </button>
            </CardContent>
          </Card>
        )}

        {/* Recipient & Shipping Address Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Shipping Information</CardTitle>
            <CardDescription>
              Enter the recipient details and Bangladesh delivery address.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="checkout-name">Recipient Full Name</Label>
                <Input
                  id="checkout-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nusrat Jahan"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="checkout-phone">Phone Number</Label>
                <Input
                  id="checkout-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="checkout-email">Order Confirmation Email</Label>
              <Input
                id="checkout-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            {/* Delivery Zone Selector */}
            <div className="space-y-2">
              <span
                id="delivery-zone-label"
                className="block text-sm font-medium leading-none"
              >
                Delivery Zone{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (Free delivery on orders{" "}
                  {formatBDT(deliveryConfig.freeDeliveryThreshold)}+)
                </span>
              </span>
              <div
                role="group"
                aria-labelledby="delivery-zone-label"
                className="grid gap-3 sm:grid-cols-2"
              >
                <button
                  type="button"
                  aria-pressed={deliveryZone === "inside_dhaka"}
                  onClick={() => {
                    setDeliveryZone("inside_dhaka");
                    if (deliveryCity.toLowerCase() !== "dhaka") {
                      setDeliveryCity("Dhaka");
                    }
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-xl border p-3.5 text-left transition-all",
                    deliveryZone === "inside_dhaka"
                      ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                      : "hover:border-emerald-300"
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold">Inside Dhaka</p>
                    <p className="text-xs text-muted-foreground">
                      Same/next-day city delivery
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700">
                    {netSubtotal >= deliveryConfig.freeDeliveryThreshold
                      ? "Free"
                      : formatBDT(deliveryConfig.insideDhakaFee)}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={deliveryZone === "outside_dhaka"}
                  onClick={() => setDeliveryZone("outside_dhaka")}
                  className={cn(
                    "flex items-center justify-between rounded-xl border p-3.5 text-left transition-all",
                    deliveryZone === "outside_dhaka"
                      ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                      : "hover:border-emerald-300"
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold">Outside Dhaka</p>
                    <p className="text-xs text-muted-foreground">
                      Nationwide courier (2–3 days)
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700">
                    {netSubtotal >= deliveryConfig.freeDeliveryThreshold
                      ? "Free"
                      : formatBDT(deliveryConfig.outsideDhakaFee)}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="checkout-city">City / District</Label>
                <Input
                  id="checkout-city"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Dhaka / Chattogram / Rajshahi"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="checkout-area">Area / Thana</Label>
                <Input
                  id="checkout-area"
                  value={deliveryArea}
                  onChange={(e) => setDeliveryArea(e.target.value)}
                  placeholder="Dhanmondi / Uttara / Boalia"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="checkout-address">
                House, Road &amp; Flat Details
              </Label>
              <Textarea
                id="checkout-address"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House 24, Road 7A, Apartment 4B..."
                rows={2}
                required
                minLength={5}
              />
            </div>

            {selectedAddressId === "new" && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="save-new-address"
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-emerald-600"
                />
                <Label
                  htmlFor="save-new-address"
                  className="cursor-pointer text-xs text-muted-foreground"
                >
                  Save this address to my Aura Shop address book for faster
                  future checkouts
                </Label>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="checkout-note">Delivery Note (Optional)</Label>
              <Input
                id="checkout-note"
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="e.g., Call upon arrival at the main gate"
                maxLength={300}
              />
            </div>
          </CardContent>
        </Card>

        {/* Payment Method Selector */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Payment Method</CardTitle>
            <CardDescription>
              Pay with Cash on Delivery upon doorstep arrival or pay securely
              online via Stripe.
            </CardDescription>
          </CardHeader>
          <CardContent
            role="group"
            aria-label="Payment method"
            className="grid gap-3 sm:grid-cols-2"
          >
            <button
              type="button"
              aria-pressed={paymentMethod === "cod"}
              onClick={() => setPaymentMethod("cod")}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-4 text-left transition-all",
                paymentMethod === "cod"
                  ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                  : "hover:border-emerald-300"
              )}
            >
              <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Pay in cash (৳ BDT) when your organic parcel arrives.
                </p>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={paymentMethod === "online"}
              onClick={() => setPaymentMethod("online")}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-4 text-left transition-all",
                paymentMethod === "online"
                  ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                  : "hover:border-emerald-300"
              )}
            >
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="text-sm font-semibold">
                  Online Payment (Stripe)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Instant debit/credit card payment via Stripe Checkout.
                </p>
              </div>
            </button>
          </CardContent>
        </Card>
      </div>

      {/* Right: Order Review, Coupon Box & Place Order */}
      <div>
        <Card className="sticky top-24">
          <CardHeader>
            <CardTitle className="text-lg">
              Your Order ({itemCount}{" "}
              {itemCount === 1 ? "item" : "items"})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-60 space-y-3 overflow-y-auto pr-1 text-sm">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {item.productName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.variantName ? `${item.variantName} • ` : ""}Qty:{" "}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {formatBDT(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <Separator />

            {/* Promo / Coupon Code Box */}
            <div className="space-y-2">
              <Label
                htmlFor="checkout-coupon"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Promo / Coupon Code
              </Label>
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
                  <span className="flex items-center gap-1.5 font-mono font-semibold text-emerald-800">
                    <Tag className="h-3.5 w-3.5" />
                    {appliedCoupon.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    aria-label="Remove coupon"
                    className="rounded p-1 text-emerald-800 hover:bg-emerald-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    id="checkout-coupon"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase());
                      if (couponError) setCouponError(null);
                    }}
                    placeholder="e.g. AURA10"
                    className="font-mono uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isCheckingCoupon}
                    onClick={handleApplyCoupon}
                  >
                    {isCheckingCoupon ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </div>
              )}
              {couponError && (
                <p role="alert" className="text-xs text-destructive">
                  {couponError}
                </p>
              )}
            </div>

            <Separator />

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">{formatBDT(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-medium">
                    -{formatBDT(discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Truck className="h-3.5 w-3.5" />
                  Delivery (
                  {deliveryZone === "inside_dhaka"
                    ? "Inside Dhaka"
                    : "Outside Dhaka"}
                  )
                </span>
                <span className="font-medium">
                  {deliveryFee === 0 ? (
                    <span className="text-emerald-700">Free (৳0)</span>
                  ) : (
                    formatBDT(deliveryFee)
                  )}
                </span>
              </div>

              <Separator />

              <div className="flex justify-between text-base font-bold">
                <span>Total Payable</span>
                <span className="text-emerald-700">
                  {formatBDT(totalPayable)}
                </span>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isPending}
              className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {paymentMethod === "online"
                    ? "Redirecting to Stripe..."
                    : "Placing Order..."}
                </>
              ) : paymentMethod === "online" ? (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  Pay {formatBDT(totalPayable)} with Stripe
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Place COD Order ({formatBDT(totalPayable)})
                </>
              )}
            </Button>

            <p className="text-center text-[11px] text-muted-foreground">
              Coupons, delivery charges, and stock are verified securely on the
              server.
            </p>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
