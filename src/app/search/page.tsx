import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { SHOP_CONFIG } from "@/lib/config";
import {
  getActiveCategories,
  searchCatalogProducts,
} from "@/lib/data/products";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";
import { SearchFilters } from "@/components/storefront/search-filters";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export const metadata: Metadata = {
  title: "Search & Browse Catalog",
  description:
    "Search and filter organic honey, cold-pressed oils, spices, and pantry staples at Aura Shop.",
};

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;

  const q = (params.q ?? "").trim();
  const category = (params.category ?? "").trim();
  const minPriceRaw = params.minPrice ? Number(params.minPrice) : undefined;
  const maxPriceRaw = params.maxPrice ? Number(params.maxPrice) : undefined;
  const minPrice =
    minPriceRaw !== undefined && Number.isFinite(minPriceRaw) && minPriceRaw >= 0
      ? minPriceRaw
      : undefined;
  const maxPrice =
    maxPriceRaw !== undefined && Number.isFinite(maxPriceRaw) && maxPriceRaw > 0
      ? maxPriceRaw
      : undefined;
  const inStock = params.inStock === "true";
  const sort =
    params.sort === "price_asc" || params.sort === "price_desc"
      ? params.sort
      : "newest";
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [profile, categories, result] = await Promise.all([
    getCurrentProfile(),
    getActiveCategories(),
    searchCatalogProducts({
      q,
      category,
      minPrice,
      maxPrice,
      inStock,
      sort,
      page,
      pageSize: SHOP_CONFIG.pagination.catalogPageSize,
    }),
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(result.totalCount / result.pageSize)
  );

  function buildPageHref(targetPage: number): string {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (category) next.set("category", category);
    if (minPrice !== undefined) next.set("minPrice", String(minPrice));
    if (maxPrice !== undefined) next.set("maxPrice", String(maxPrice));
    if (inStock) next.set("inStock", "true");
    if (sort !== "newest") next.set("sort", sort);
    if (targetPage > 1) next.set("page", String(targetPage));
    const qs = next.toString();
    return qs ? `/search?${qs}` : "/search";
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {q ? `Search results for "${q}"` : "Browse All Products"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.totalCount} product{result.totalCount === 1 ? "" : "s"}{" "}
            found
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          {/* URL-Synced Sidebar Filters */}
          <div>
            <SearchFilters
              key={`${category}-${params.minPrice ?? ""}-${params.maxPrice ?? ""}-${inStock}-${sort}`}
              categories={categories}
              selectedCategory={category}
              minPrice={params.minPrice ?? ""}
              maxPrice={params.maxPrice ?? ""}
              inStockOnly={inStock}
              sort={sort}
            />
          </div>

          {/* Results & Pagination */}
          <div>
            {result.products.length === 0 ? (
              <div className="rounded-xl border border-dashed py-16 text-center">
                <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
                <h2 className="mt-3 text-lg font-semibold">
                  No matching products found
                </h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  Try clearing some filters, broadening your price range, or
                  searching for another organic pantry staple.
                </p>
                <Link
                  href="/search"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "mt-5 bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  Clear All Filters
                </Link>
              </div>
            ) : (
              <>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {result.products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-3">
                    {page > 1 && (
                      <Link
                        href={buildPageHref(page - 1)}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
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
                        href={buildPageHref(page + 1)}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}