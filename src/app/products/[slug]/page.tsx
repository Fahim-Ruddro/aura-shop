import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import {
  canUserReviewProduct,
  getActiveCategories,
  getProductBySlug,
  getProductReviews,
  getRelatedProducts,
} from "@/lib/data/products";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetailClient } from "@/components/storefront/product-detail-client";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return { title: "Product Not Found" };
  }

  return {
    title: product.name,
    description:
      product.short_description ||
      `Buy authentic ${product.name} online at Aura Shop.`,
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const [profile, categories, relatedProducts, reviews] = await Promise.all([
    getCurrentProfile(),
    getActiveCategories(),
    getRelatedProducts(product.category_id, product.id, 4),
    getProductReviews(product.id),
  ]);

  let initialWishlisted = false;
  let canReview = false;

  if (profile) {
    const supabase = await createClient();
    const [{ data: wishItem }, eligible] = await Promise.all([
      supabase
        .from("wishlist_items")
        .select("id")
        .eq("user_id", profile.id)
        .eq("product_id", product.id)
        .maybeSingle(),
      canUserReviewProduct(profile.id, product.id),
    ]);
    initialWishlisted = Boolean(wishItem);
    canReview = eligible;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
            Home
          </Link>
          {product.categories && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <Link
                href={`/categories/${product.categories.slug}`}
                className="hover:text-foreground"
              >
                {product.categories.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">{product.name}</span>
        </nav>

        <ProductDetailClient
          product={product}
          profile={profile}
          initialWishlisted={initialWishlisted}
          reviews={reviews}
          canReview={canReview}
        />

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section
            aria-labelledby="related-products-heading"
            className="mt-16 border-t pt-12"
          >
            <h2
              id="related-products-heading"
              className="mb-6 text-2xl font-bold tracking-tight"
            >
              More from {product.categories?.name ?? "This Collection"}
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StorefrontFooter />
    </div>
  );
}