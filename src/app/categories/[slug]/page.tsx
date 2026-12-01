import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Home } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import {
  getActiveCategories,
  getCategoryBySlug,
  searchCatalogProducts,
} from "@/lib/data/products";
import { SHOP_CONFIG } from "@/lib/config";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; page?: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);

  if (!category) {
    return { title: "Category Not Found" };
  }

  return {
    title: category.name,
    description:
      category.description ||
      `Browse organic ${category.name} products at Aura Shop.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const sort =
    query.sort === "price_asc" || query.sort === "price_desc"
      ? query.sort
      : "newest";
  const parsedPage = Number.parseInt(query.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [profile, categories, catalogResult] = await Promise.all([
    getCurrentProfile(),
    getActiveCategories(),
    searchCatalogProducts({
      category: category.slug,
      sort,
      page,
      pageSize: SHOP_CONFIG.pagination.catalogPageSize,
    }),
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(catalogResult.totalCount / catalogResult.pageSize)
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">{category.name}</span>
        </nav>

        {/* Category Header + Sort */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {category.name}
            </h1>
            {category.description && (
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                {category.description}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {catalogResult.totalCount} product
              {catalogResult.totalCount === 1 ? "" : "s"} available
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Sort by:</span>
            <Link
              href={`/categories/${category.slug}?sort=newest`}
              className={cn(
                buttonVariants({
                  variant: sort === "newest" ? "default" : "outline",
                  size: "sm",
                }),
                sort === "newest" &&
                  "bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              Newest
            </Link>
            <Link
              href={`/categories/${category.slug}?sort=price_asc`}
              className={cn(
                buttonVariants({
                  variant: sort === "price_asc" ? "default" : "outline",
                  size: "sm",
                }),
                sort === "price_asc" &&
                  "bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              Price: Low–High
            </Link>
            <Link
              href={`/categories/${category.slug}?sort=price_desc`}
              className={cn(
                buttonVariants({
                  variant: sort === "price_desc" ? "default" : "outline",
                  size: "sm",
                }),
                sort === "price_desc" &&
                  "bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              Price: High–Low
            </Link>
          </div>
        </div>

        {/* Product Grid */}
        {catalogResult.products.length === 0 ? (
          <div className="rounded-xl border border-dashed py-16 text-center">
            <p className="font-medium text-foreground">
              No products in this category yet
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Check back soon or browse our other organic collections.
            </p>
            <Link
              href="/search"
              className={cn(
                buttonVariants({ size: "sm" }),
                "mt-4 bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              Browse All Products
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {catalogResult.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                {page > 1 && (
                  <Link
                    href={`/categories/${category.slug}?sort=${sort}&page=${page - 1}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Previous
                  </Link>
                )}
                <span className="text-xs font-medium text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                {page < totalPages && (
                  <Link
                    href={`/categories/${category.slug}?sort=${sort}&page=${page + 1}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Next
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <StorefrontFooter />
    </div>
  );
}