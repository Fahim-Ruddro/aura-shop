"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Heart,
  Leaf,
  LogIn,
  LogOut,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { useCart } from "@/context/cart-context";
import { isAdminPanelRole } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { Category, Profile } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface StorefrontHeaderProps {
  profile: Profile | null;
  categories?: Category[];
}

export function StorefrontHeader({
  profile,
  categories = [],
}: StorefrontHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { itemCount } = useCart();

  const currentQuery =
    pathname === "/search" ? (searchParams.get("q") ?? "") : "";
  const [searchValue, setSearchValue] = useState(currentQuery);
  const [prevQuery, setPrevQuery] = useState(currentQuery);
  const isFirstRender = useRef(true);

  if (prevQuery !== currentQuery) {
    setPrevQuery(currentQuery);
    setSearchValue(currentQuery);
  }

  // Debounced search navigation (350ms)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const trimmed = searchValue.trim();
    if (trimmed === currentQuery.trim()) return;

    const timer = setTimeout(() => {
      if (trimmed) {
        const params = new URLSearchParams(
          pathname === "/search" ? searchParams.toString() : ""
        );
        params.set("q", trimmed);
        params.delete("page");
        router.push(`/search?${params.toString()}`);
      } else if (pathname === "/search") {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("q");
        params.delete("page");
        const qs = params.toString();
        router.push(qs ? `/search?${qs}` : "/search");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchValue, currentQuery, pathname, router, searchParams]);

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
  }

  const isStaffMember = isAdminPanelRole(profile?.role);

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-emerald-700"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span>Aura Shop</span>
            <span className="ml-2 hidden text-xs font-normal text-muted-foreground lg:inline">
              Organic &amp; Specialty Grocery
            </span>
          </div>
        </Link>

        {/* Debounced Search Box */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="order-3 w-full md:order-2 md:max-w-md md:flex-1"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search raw honey, mustard oil, spices..."
              aria-label="Search products"
              className="pl-9 pr-8"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => {
                  setSearchValue("");
                  if (pathname === "/search") {
                    router.push("/search");
                  }
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>

        {/* Right Actions: Wishlist, Cart, Account / Log In */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          {profile && (
            <Link
              href="/account/wishlist"
              aria-label="Saved wishlist"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "px-2.5"
              )}
            >
              <Heart className="h-4 w-4 text-rose-600" />
              <span className="ml-1.5 hidden sm:inline">Wishlist</span>
            </Link>
          )}

          <Link
            href="/cart"
            aria-label={`Shopping cart with ${itemCount} items`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "relative"
            )}
          >
            <ShoppingCart className="h-4 w-4 text-emerald-700" />
            <span className="ml-1.5">Cart</span>
            {itemCount > 0 && (
              <Badge className="ml-1.5 bg-emerald-600 px-1.5 py-0 text-[11px] text-white hover:bg-emerald-600">
                {itemCount}
              </Badge>
            )}
          </Link>

          {profile ? (
            <div className="flex items-center gap-1.5">
              {isStaffMember && (
                <Link
                  href="/admin"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <ShieldCheck className="mr-1.5 h-4 w-4" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              )}

              <Link
                href="/account"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <User className="h-4 w-4" />
                <span className="hidden max-w-28 truncate sm:inline">
                  {profile.full_name || "Account"}
                </span>
              </Link>

              <Link
                href="/account/orders"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden lg:inline-flex"
                )}
              >
                <Package className="mr-1.5 h-4 w-4" />
                Orders
              </Link>

              <form action={logoutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  aria-label="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </form>
            </div>
          ) : (
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "sm" }),
                "bg-emerald-600 text-white hover:bg-emerald-700"
              )}
            >
              <LogIn className="mr-1.5 h-4 w-4" />
              Log in
            </Link>
          )}
        </div>
      </div>

      {/* Category Navigation Strip */}
      {categories.length > 0 && (
        <nav
          aria-label="Product categories"
          className="border-t bg-muted/30"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-1.5 text-xs">
            <Link
              href="/search"
              className={cn(
                "shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors hover:bg-background hover:text-emerald-700",
                pathname === "/search"
                  ? "bg-background text-emerald-700 shadow-2xs"
                  : "text-muted-foreground"
              )}
            >
              All Products
            </Link>
            {categories.map((cat) => {
              const isActive = pathname === `/categories/${cat.slug}`;
              return (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors hover:bg-background hover:text-emerald-700",
                    isActive
                      ? "bg-background text-emerald-700 shadow-2xs"
                      : "text-muted-foreground"
                  )}
                >
                  {cat.name}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}