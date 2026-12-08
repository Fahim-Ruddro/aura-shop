import Link from "next/link";
import {
  ArrowRight,
  Package,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { getCurrentProfile } from "@/lib/auth/guards";
import { isAdminPanelRole } from "@/lib/auth/permissions";
import {
  getActiveCategories,
  getFeaturedProducts,
  getNewArrivals,
} from "@/lib/data/products";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { HomeBanner } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

interface HomePageProps {
  searchParams: Promise<{ error?: string }>;
}

async function getActiveHomeBanners(): Promise<HomeBanner[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("home_banners")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });
    return (data ?? []) as HomeBanner[];
  } catch {
    return [];
  }
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const [profile, categories, featuredProducts, newArrivals, activeBanners] =
    await Promise.all([
      getCurrentProfile(),
      getActiveCategories(),
      getFeaturedProducts(8),
      getNewArrivals(8),
      getActiveHomeBanners(),
    ]);

  const isStaffMember = isAdminPanelRole(profile?.role);
  const heroBanner = activeBanners[0] ?? {
    id: "default-hero",
    badge_text: "100% Authentic Bangladesh Origin",
    title: "Pure Organic Pantry Staples, Delivered Across Bangladesh.",
    subtitle:
      "Sundarbans raw honey, wood-pressed mustard oil, aromatic Chinigura rice, and pure spices—sourced directly from trusted growers in BDT (৳). Free delivery on orders over ৳2,000.",
    cta_label: "Shop All Products",
    cta_href: "/search",
    secondary_cta_label: "Filter & Search Catalog",
    secondary_cta_href: "/search?inStock=true",
    image_url: null,
    display_order: 1,
    is_active: true,
    created_at: "",
    updated_at: "",
  };
  const promoBanners = activeBanners.slice(1);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader profile={profile} categories={categories} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {params.error === "unauthorized" && (
          <div
            role="alert"
            className="mb-8 flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Access Denied</p>
              <p>
                Customer accounts cannot access the <code>/admin</code>{" "}
                dashboard or staff actions.
              </p>
            </div>
          </div>
        )}

        {/* Primary Hero Banner */}
        <section className="relative overflow-hidden rounded-2xl border bg-linear-to-br from-emerald-50 via-background to-amber-50/40 p-8 sm:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              {heroBanner.badge_text && (
                <Badge className="mb-4 bg-emerald-600 text-white hover:bg-emerald-600">
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  {heroBanner.badge_text}
                </Badge>
              )}
              <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                {heroBanner.title}
              </h1>
              {heroBanner.subtitle && (
                <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
                  {heroBanner.subtitle}
                </p>
              )}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={heroBanner.cta_href || "/search"}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <ShoppingBag className="mr-2 h-5 w-5" />
                  {heroBanner.cta_label || "Shop All Products"}
                </Link>
                {heroBanner.secondary_cta_label &&
                  heroBanner.secondary_cta_href && (
                    <Link
                      href={heroBanner.secondary_cta_href}
                      className={buttonVariants({
                        variant: "outline",
                        size: "lg",
                      })}
                    >
                      <Search className="mr-2 h-4 w-4" />
                      {heroBanner.secondary_cta_label}
                    </Link>
                  )}
                {isStaffMember && (
                  <Link
                    href="/admin"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "lg",
                    })}
                  >
                    <ShieldCheck className="mr-2 h-5 w-5 text-emerald-700" />
                    Open Admin Panel
                  </Link>
                )}
              </div>
            </div>

            {heroBanner.image_url && (
              <div className="overflow-hidden rounded-xl border bg-background shadow-sm lg:w-80">
                <img
                  src={heroBanner.image_url}
                  alt={heroBanner.title}
                  className="h-60 w-full object-cover"
                />
              </div>
            )}
          </div>
        </section>

        {/* Additional Promotional Banners */}
        {promoBanners.length > 0 && (
          <section
            aria-label="Promotional offers"
            className="mt-6 grid gap-4 sm:grid-cols-2"
          >
            {promoBanners.map((banner) => (
              <div
                key={banner.id}
                className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 p-6"
              >
                <div className="space-y-2">
                  {banner.badge_text && (
                    <Badge
                      variant="outline"
                      className="border-emerald-300 bg-background text-emerald-800"
                    >
                      {banner.badge_text}
                    </Badge>
                  )}
                  <h2 className="text-lg font-bold text-foreground">
                    {banner.title}
                  </h2>
                  {banner.subtitle && (
                    <p className="text-sm text-muted-foreground">
                      {banner.subtitle}
                    </p>
                  )}
                </div>
                <div className="mt-4">
                  <Link
                    href={banner.cta_href || "/search"}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "bg-emerald-600 text-white hover:bg-emerald-700"
                    )}
                  >
                    {banner.cta_label}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Shop by Category */}
        {categories.length > 0 && (
          <section aria-labelledby="categories-heading" className="mt-12">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="categories-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  Shop by Category
                </h2>
                <p className="text-sm text-muted-foreground">
                  Explore {categories.length} curated organic and specialty
                  collections.
                </p>
              </div>
              <Link
                href="/search"
                className="inline-flex items-center text-sm font-medium text-emerald-700 hover:underline"
              >
                View full catalog
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/categories/${category.slug}`}
                  className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-all hover:border-emerald-300 hover:shadow-sm"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <Package className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-foreground group-hover:text-emerald-700">
                      {category.name}
                    </h3>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {category.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Featured Products */}
        {featuredProducts.length > 0 && (
          <section aria-labelledby="featured-heading" className="mt-14">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="featured-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  Featured Harvests
                </h2>
                <p className="text-sm text-muted-foreground">
                  Customer favorites and seasonal single-origin picks.
                </p>
              </div>
              <Link
                href="/search"
                className="inline-flex items-center text-sm font-medium text-emerald-700 hover:underline"
              >
                Browse all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {newArrivals.length > 0 && (
          <section aria-labelledby="arrivals-heading" className="mt-14">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="arrivals-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  New Arrivals
                </h2>
                <p className="text-sm text-muted-foreground">
                  Freshly stocked pantry staples and small-batch harvests.
                </p>
              </div>
              <Link
                href="/search?sort=newest"
                className="inline-flex items-center text-sm font-medium text-emerald-700 hover:underline"
              >
                See newest
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {newArrivals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StorefrontFooter />
    </div>
  );
}