"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ProductDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <AlertCircle className="h-12 w-12 text-destructive" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">
        Unable to Load Product
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Something went wrong while fetching this product. Please try again.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={() => reset()} variant="default">
          Try Again
        </Button>
        <Link href="/search" className={buttonVariants({ variant: "outline" })}>
          Back to Catalog
        </Link>
      </div>
    </div>
  );
}