import Link from "next/link";
import { Leaf } from "lucide-react";

export function StorefrontFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/20">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <Leaf className="h-4 w-4 text-emerald-600" />
          <span>Aura Shop</span>
          <span className="font-normal text-muted-foreground">
            — Purely Sourced Organic &amp; Specialty Foods in BDT (৳)
          </span>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap gap-4">
          <Link href="/search" className="hover:text-foreground">
            Catalog
          </Link>
          <Link href="/cart" className="hover:text-foreground">
            Shopping Cart
          </Link>
          <Link href="/account/orders" className="hover:text-foreground">
            My Orders
          </Link>
          <Link href="/account" className="hover:text-foreground">
            Account
          </Link>
        </nav>
      </div>
    </footer>
  );
}