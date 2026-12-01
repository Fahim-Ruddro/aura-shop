"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, MapPin, Package, User } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCOUNT_LINKS = [
  {
    href: "/account",
    label: "Profile & Overview",
    icon: User,
    exact: true,
  },
  {
    href: "/account/orders",
    label: "My Orders",
    icon: Package,
    exact: false,
  },
  {
    href: "/account/addresses",
    label: "Saved Addresses",
    icon: MapPin,
    exact: true,
  },
  {
    href: "/account/wishlist",
    label: "Wishlist",
    icon: Heart,
    exact: true,
  },
] as const;

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Customer account navigation"
      className="flex flex-row gap-1.5 overflow-x-auto rounded-xl border bg-card p-2 lg:flex-col"
    >
      {ACCOUNT_LINKS.map((item) => {
        const Icon = item.icon;
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-emerald-600 text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}