"use client";

import Image from "next/image";
import Link from "next/link";
import { Package, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/context/cart-context";
import { SHOP_CONFIG } from "@/lib/config";
import { formatBDT } from "@/lib/format";
import type { ProductWithCategory } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

interface ProductCardProps {
  product: ProductWithCategory;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();

  const activeVariants = (product.product_variants ?? [])
    .filter((v) => v.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const defaultVariant =
    activeVariants.find((v) => v.stock > 0) ?? activeVariants[0] ?? null;

  const basePrice = defaultVariant
    ? Number(defaultVariant.price)
    : Number(product.price);
  const salePrice = defaultVariant
    ? defaultVariant.sale_price !== null
      ? Number(defaultVariant.sale_price)
      : null
    : product.sale_price !== null
      ? Number(product.sale_price)
      : null;

  const effectivePrice = salePrice ?? basePrice;
  const effectiveStock = defaultVariant ? defaultVariant.stock : product.stock;
  const totalProductStock =
    activeVariants.length > 0
      ? activeVariants.reduce((sum, v) => sum + v.stock, 0)
      : product.stock;

  const isOutOfStock = totalProductStock <= 0;
  const isLowStock =
    !isOutOfStock && totalProductStock <= SHOP_CONFIG.lowStockThreshold;

  const primaryImage =
    product.image_url ||
    product.product_images?.find((img) => img.is_primary)?.image_url ||
    product.product_images?.[0]?.image_url ||
    null;

  async function handleQuickAdd() {
    if (isOutOfStock || effectiveStock <= 0) {
      toast.error("This item is currently out of stock.");
      return;
    }

    await addItem({
      productId: product.id,
      variantId: defaultVariant ? defaultVariant.id : null,
      productName: product.name,
      productSlug: product.slug,
      variantName: defaultVariant ? defaultVariant.name : null,
      imageUrl: primaryImage,
      unitPrice: effectivePrice,
      maxStock: effectiveStock,
      quantity: 1,
    });

    toast.success(
      `Added ${product.name}${defaultVariant ? ` (${defaultVariant.name})` : ""} to cart`
    );
  }

  return (
    <Card className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-4/3 w-full overflow-hidden bg-muted/40"
      >
        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <Package className="h-10 w-10 text-emerald-700/40" />
            <span className="text-xs font-medium">
              {product.categories?.name ?? "Aura Shop"}
            </span>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {salePrice !== null && (
            <Badge className="bg-rose-600 text-white hover:bg-rose-600">
              Sale
            </Badge>
          )}
          {isOutOfStock ? (
            <Badge variant="destructive">Out of stock</Badge>
          ) : isLowStock ? (
            <Badge className="bg-amber-500 text-white hover:bg-amber-500">
              Only {totalProductStock} left
            </Badge>
          ) : null}
        </div>
      </Link>

      <CardHeader className="space-y-1 p-4 pb-2">
        {product.categories && (
          <Link
            href={`/categories/${product.categories.slug}`}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            {product.categories.name}
          </Link>
        )}
        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-1 text-base font-semibold text-foreground hover:text-emerald-700"
        >
          {product.name}
        </Link>
        {defaultVariant && (
          <p className="text-xs text-muted-foreground">
            Pack: {defaultVariant.name}
          </p>
        )}
      </CardHeader>

      <CardContent className="flex-1 px-4 pb-2">
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {product.short_description}
        </p>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 border-t bg-muted/10 p-4 pt-3">
        <div>
          <span className="text-base font-bold text-foreground">
            {formatBDT(effectivePrice)}
          </span>
          {salePrice !== null && (
            <span className="ml-1.5 text-xs text-muted-foreground line-through">
              {formatBDT(basePrice)}
            </span>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          disabled={isOutOfStock}
          onClick={handleQuickAdd}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
          {isOutOfStock ? "Sold Out" : "Add"}
        </Button>
      </CardFooter>
    </Card>
  );
}