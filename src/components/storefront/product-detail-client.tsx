"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Globe,
  Heart,
  Loader2,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { submitProductReviewAction } from "@/actions/reviews";
import { toggleWishlistAction } from "@/actions/wishlist";
import { useCart } from "@/context/cart-context";
import { SHOP_CONFIG } from "@/lib/config";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  Profile,
  ProductReview,
  ProductVariant,
  ProductWithCategory,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

interface ProductDetailClientProps {
  product: ProductWithCategory;
  profile: Profile | null;
  initialWishlisted: boolean;
  reviews: ProductReview[];
  canReview: boolean;
}

export function ProductDetailClient({
  product,
  profile,
  initialWishlisted,
  reviews,
  canReview,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem } = useCart();

  const activeVariants = useMemo<ProductVariant[]>(() => {
    return (product.product_variants ?? [])
      .filter((v) => v.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }, [product.product_variants]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    () => {
      const inStockVariant = activeVariants.find((v) => v.stock > 0);
      return (inStockVariant ?? activeVariants[0])?.id ?? null;
    }
  );

  const selectedVariant = useMemo(
    () => activeVariants.find((v) => v.id === selectedVariantId) ?? null,
    [activeVariants, selectedVariantId]
  );

  // Build ordered gallery URLs (primary product image + multi-image gallery)
  const galleryImages = useMemo(() => {
    const urls: Array<{ url: string; alt: string }> = [];
    if (product.image_url) {
      urls.push({ url: product.image_url, alt: product.name });
    }
    const sortedGallery = [...(product.product_images ?? [])].sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.display_order - b.display_order;
    });
    for (const img of sortedGallery) {
      if (!urls.some((item) => item.url === img.image_url)) {
        urls.push({
          url: img.image_url,
          alt: img.alt_text || product.name,
        });
      }
    }
    return urls;
  }, [product.image_url, product.name, product.product_images]);

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(initialWishlisted);
  const [isWishlistPending, startWishlistTransition] = useTransition();

  // Review form state
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [isReviewPending, startReviewTransition] = useTransition();

  const basePrice = selectedVariant
    ? Number(selectedVariant.price)
    : Number(product.price);
  const salePrice = selectedVariant
    ? selectedVariant.sale_price !== null
      ? Number(selectedVariant.sale_price)
      : null
    : product.sale_price !== null
      ? Number(product.sale_price)
      : null;

  const effectivePrice = salePrice ?? basePrice;
  const availableStock = selectedVariant
    ? selectedVariant.stock
    : product.stock;
  const isOutOfStock = availableStock <= 0;
  const isLowStock =
    !isOutOfStock && availableStock <= SHOP_CONFIG.lowStockThreshold;

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, rev) => acc + rev.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  function handleSelectVariant(variant: ProductVariant) {
    setSelectedVariantId(variant.id);
    setQuantity((prev) =>
      variant.stock > 0 ? Math.min(prev, variant.stock) : 1
    );
  }

  async function handleAddToCart() {
    if (isOutOfStock) {
      toast.error("Selected pack size is currently out of stock.");
      return;
    }

    const safeQty = Math.max(1, Math.min(quantity, availableStock));
    await addItem({
      productId: product.id,
      variantId: selectedVariant ? selectedVariant.id : null,
      productName: product.name,
      productSlug: product.slug,
      variantName: selectedVariant ? selectedVariant.name : null,
      imageUrl: galleryImages[0]?.url ?? null,
      unitPrice: effectivePrice,
      maxStock: availableStock,
      quantity: safeQty,
    });

    toast.success(
      `Added ${safeQty} × ${product.name}${
        selectedVariant ? ` (${selectedVariant.name})` : ""
      } to your cart.`
    );
  }

  function handleToggleWishlist() {
    if (!profile) {
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }

    startWishlistTransition(async () => {
      const result = await toggleWishlistAction(
        product.id,
        `/products/${product.slug}`
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      const nextSaved = Boolean(result.saved);
      setIsWishlisted(nextSaved);
      toast.success(
        nextSaved ? "Saved to your wishlist" : "Removed from your wishlist"
      );
    });
  }

  function handleReviewSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("product_id", product.id);
    formData.set("slug", product.slug);
    formData.set("rating", String(rating));
    formData.set("title", reviewTitle);
    formData.set("comment", reviewComment);

    startReviewTransition(async () => {
      const result = await submitProductReviewAction(formData);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success ?? "Review submitted!");
      setReviewTitle("");
      setReviewComment("");
      router.refresh();
    });
  }

  const activeImage = galleryImages[selectedImageIndex] ?? null;

  return (
    <div className="space-y-12">
      {/* Main 2-Column Product Showcase */}
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Left: Multi-Image Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border bg-muted/30">
            {activeImage ? (
              <Image
                src={activeImage.url}
                alt={activeImage.alt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-muted-foreground">
                <Package className="h-16 w-16 text-emerald-700/40" />
                <span className="text-sm font-medium">
                  {product.categories?.name ?? "Aura Shop Specialty"}
                </span>
              </div>
            )}

            <div className="absolute left-3 top-3 flex flex-wrap gap-2">
              {salePrice !== null && (
                <Badge className="bg-rose-600 text-white hover:bg-rose-600">
                  Save {formatBDT(basePrice - salePrice)}
                </Badge>
              )}
              {isOutOfStock ? (
                <Badge variant="destructive">Out of Stock</Badge>
              ) : isLowStock ? (
                <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                  Low Stock — Only {availableStock} left
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="bg-emerald-50 text-emerald-800"
                >
                  In Stock ({availableStock} available)
                </Badge>
              )}
            </div>
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={cn(
                    "relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                    selectedImageIndex === idx
                      ? "border-emerald-600 ring-2 ring-emerald-600/20"
                      : "border-transparent opacity-70 hover:opacity-100"
                  )}
                >
                  <Image
                    src={img.url}
                    alt={img.alt}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info, Variant Selector, Quantity, Cart & Wishlist */}
        <div className="flex flex-col space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.categories && (
                <Link
                  href={`/categories/${product.categories.slug}`}
                  className="font-semibold uppercase tracking-wider text-emerald-700 hover:underline"
                >
                  {product.categories.name}
                </Link>
              )}
              {product.country_of_origin && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  • <Globe className="h-3.5 w-3.5" /> Origin:{" "}
                  {product.country_of_origin}
                </span>
              )}
              {selectedVariant?.sku && (
                <span className="font-mono text-muted-foreground">
                  • SKU: {selectedVariant.sku}
                </span>
              )}
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {product.name}
            </h1>

            {/* Rating Summary */}
            <div className="flex items-center gap-2 text-sm">
              <div className="flex items-center text-amber-500">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={cn(
                      "h-4 w-4",
                      star <= Math.round(averageRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/40"
                    )}
                  />
                ))}
              </div>
              <span className="font-medium">
                {reviews.length > 0 ? `${averageRating} / 5` : "No reviews yet"}
              </span>
              <span className="text-muted-foreground">
                ({reviews.length}{" "}
                {reviews.length === 1 ? "verified review" : "verified reviews"})
              </span>
            </div>
          </div>

          {/* Price Display */}
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-emerald-700">
              {formatBDT(effectivePrice)}
            </span>
            {salePrice !== null && (
              <span className="text-lg text-muted-foreground line-through">
                {formatBDT(basePrice)}
              </span>
            )}
          </div>

          {product.short_description && (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {product.short_description}
            </p>
          )}

          <Separator />

          {/* Pack / Size Variants */}
          {activeVariants.length > 0 && (
            <div className="space-y-3">
              <Label className="text-sm font-semibold">
                Select Pack Size:{" "}
                <span className="font-normal text-muted-foreground">
                  {selectedVariant?.name}
                </span>
              </Label>
              <div className="flex flex-wrap gap-2.5">
                {activeVariants.map((variant) => {
                  const isSelected = variant.id === selectedVariant?.id;
                  const variantPrice =
                    variant.sale_price !== null
                      ? Number(variant.sale_price)
                      : Number(variant.price);
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleSelectVariant(variant)}
                      className={cn(
                        "flex flex-col items-start rounded-lg border px-4 py-2.5 text-left transition-all",
                        isSelected
                          ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                          : "border-input bg-background hover:border-emerald-300",
                        variant.stock <= 0 && "opacity-60"
                      )}
                    >
                      <span className="text-sm font-semibold text-foreground">
                        {variant.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatBDT(variantPrice)} •{" "}
                        {variant.stock > 0
                          ? `${variant.stock} in stock`
                          : "Sold out"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Stepper + Add to Cart + Wishlist */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center rounded-lg border bg-background">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span
                aria-live="polite"
                className="w-12 text-center text-sm font-semibold"
              >
                {isOutOfStock ? 0 : quantity}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isOutOfStock || quantity >= availableStock}
                onClick={() =>
                  setQuantity((q) => Math.min(availableStock, q + 1))
                }
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700 sm:min-w-48"
            >
              <ShoppingCart className="mr-2 h-5 w-5" />
              {isOutOfStock ? "Out of Stock" : "Add to Cart"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isWishlistPending}
              onClick={handleToggleWishlist}
              aria-label={
                isWishlisted ? "Remove from wishlist" : "Save to wishlist"
              }
              className={cn(
                isWishlisted && "border-rose-300 bg-rose-50 text-rose-700"
              )}
            >
              <Heart
                className={cn(
                  "mr-2 h-4 w-4",
                  isWishlisted && "fill-rose-600 text-rose-600"
                )}
              />
              {isWishlisted ? "Saved" : "Wishlist"}
            </Button>
          </div>

          {/* Delivery & Quality Guarantees */}
          <div className="grid gap-3 rounded-xl border bg-muted/20 p-4 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold text-foreground">
                  Fast Bangladesh Delivery
                </p>
                <p className="text-muted-foreground">
                  ৳60 Inside Dhaka • ৳120 Outside Dhaka • Free over ৳2,000
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold text-foreground">
                  100% Pure &amp; Lab-Tested
                </p>
                <p className="text-muted-foreground">
                  Direct grower sourcing with Cash on Delivery &amp; Card support
                </p>
              </div>
            </div>
          </div>

          {/* Full Product Description */}
          {product.full_description && (
            <div className="space-y-2 pt-2">
              <h2 className="text-base font-semibold">About This Harvest</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {product.full_description}
              </p>
            </div>
          )}
        </div>
      </div>

      <Separator />

      {/* Verified Buyer Reviews Section */}
      <section aria-labelledby="reviews-heading" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="reviews-heading"
              className="text-2xl font-bold tracking-tight"
            >
              Verified Customer Reviews ({reviews.length})
            </h2>
            <p className="text-sm text-muted-foreground">
              Reviews can only be submitted by customers who have purchased
              this item.
            </p>
          </div>
        </div>

        {/* Review Submission Form (Only rendered for eligible verified buyers) */}
        {canReview && (
          <form
            onSubmit={handleReviewSubmit}
            className="space-y-4 rounded-xl border bg-emerald-50/40 p-6"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <span>Write a Verified Buyer Review</span>
            </div>

            <div className="space-y-1.5">
              <Label>Your Rating</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`Rate ${value} out of 5 stars`}
                    className="rounded p-1 hover:bg-amber-100/60"
                  >
                    <Star
                      className={cn(
                        "h-6 w-6",
                        value <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/40"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-title">Headline (Optional)</Label>
              <Input
                id="review-title"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="e.g., Pure floral aroma and thick texture"
                maxLength={120}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-comment">Your Review</Label>
              <Textarea
                id="review-comment"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your experience with quality, packaging, and taste..."
                rows={3}
                required
                minLength={5}
                maxLength={1000}
              />
            </div>

            <Button
              type="submit"
              disabled={isReviewPending}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isReviewPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Publishing...
                </>
              ) : (
                "Submit Review"
              )}
            </Button>
          </form>
        )}

        {/* Existing Reviews List */}
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
            No customer reviews yet. Order this product to be the first
            verified reviewer!
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="space-y-2 rounded-xl border bg-card p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={cn(
                          "h-4 w-4",
                          star <= review.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/30"
                        )}
                      />
                    ))}
                  </div>
                  <Badge
                    variant="secondary"
                    className="bg-emerald-50 text-[11px] text-emerald-800"
                  >
                    Verified Buyer
                  </Badge>
                </div>

                {review.title && (
                  <h3 className="font-semibold text-foreground">
                    {review.title}
                  </h3>
                )}

                <p className="text-sm text-muted-foreground">
                  {review.comment}
                </p>

                <p className="pt-1 text-xs text-muted-foreground">
                  By{" "}
                  <strong className="font-medium text-foreground">
                    {review.profiles?.full_name || "Aura Shop Customer"}
                  </strong>{" "}
                  on{" "}
                  {new Date(review.created_at).toLocaleDateString("en-BD", {
                    dateStyle: "medium",
                  })}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}