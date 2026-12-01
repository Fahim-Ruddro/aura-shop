import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function ProductNotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <PackageSearch className="h-12 w-12 text-muted-foreground" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">
        Product Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        This product may have been archived or the link may be incorrect.
      </p>
      <Link
        href="/search"
        className={cn(
          buttonVariants({ size: "sm" }),
          "mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
        )}
      >
        Browse All Active Products
      </Link>
    </div>
  );
}