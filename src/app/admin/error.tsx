"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AdminErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AdminError({ error, reset }: AdminErrorProps) {
  useEffect(() => {
    console.error("Admin console error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <Card role="alert" className="w-full max-w-lg border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Something went wrong loading this admin page
          </CardTitle>
          <CardDescription>
            {error.message ||
              "An unexpected error occurred while fetching admin data."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={reset}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <RotateCcw className="mr-1.5 h-4 w-4" />
            Try Again
          </Button>
          <Link
            href="/admin"
            className={buttonVariants({ variant: "outline" })}
          >
            Return to Dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}