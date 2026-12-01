"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartOff, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { toggleWishlistAction } from "@/actions/wishlist";
import { cn } from "@/lib/utils";
import type { WishlistItemRecord } from "@/types/database";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";

interface WishlistGridProps {
  items: WishlistItemRecord[];
}

export function WishlistGrid({ items }: WishlistGridProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const validItems = items.filter((item) => Boolean(item.products));

  if (validItems.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card py-16 text-center">
        <HeartOff className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="mt-3 text-lg font-semibold">Your wishlist is empty</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Tap the Wishlist button on any product page to save your favorite
          organic harvests for later.
        </p>
        <Link
          href="/search"
          className={cn(
            buttonVariants({ size: "sm" }),
            "mt-5 bg-emerald-600 text-white hover:bg-emerald-700"
          )}
        >
          <ShoppingBag className="mr-1.5 h-4 w-4" />
          Explore Products
        </Link>
      </div>
    );
  }

  function handleRemove(productId: string) {
    startTransition(async () => {
      const result = await toggleWishlistAction(
        productId,
        "/account/wishlist"
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Removed from wishlist.");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {validItems.map((entry) => {
        const product = entry.products!;
        return (
          <div key={entry.id} className="flex flex-col gap-2">
            <ProductCard product={product} />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => handleRemove(product.id)}
              className="w-full text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Remove from Wishlist
            </Button>
          </div>
        );
      })}
    </div>
  );
}