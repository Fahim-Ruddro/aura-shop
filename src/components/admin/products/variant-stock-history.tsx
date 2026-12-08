"use client";

import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ProductVariant,
  StockMovementType,
  StockMovementWithDetails,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface VariantStockHistoryProps {
  variants: ProductVariant[];
  movements: StockMovementWithDetails[];
}

const MOVEMENT_BADGES: Record<StockMovementType, string> = {
  restock: "bg-emerald-600 text-white hover:bg-emerald-600",
  return: "bg-sky-600 text-white hover:bg-sky-600",
  correction: "bg-slate-200 text-slate-800 hover:bg-slate-200",
  damage: "bg-rose-600 text-white hover:bg-rose-600",
  order: "bg-amber-600 text-white hover:bg-amber-600",
};

export function VariantStockHistory({
  variants,
  movements,
}: VariantStockHistoryProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>("all");

  const filteredMovements = useMemo(() => {
    if (selectedVariantId === "all") return movements;
    return movements.filter((m) => m.variant_id === selectedVariantId);
  }, [movements, selectedVariantId]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-emerald-600" />
            Variant Stock History ({filteredMovements.length})
          </CardTitle>
          <CardDescription>
            Audit log of restocks, order deductions, returns, damage, and manual
            corrections per size variant.
          </CardDescription>
        </div>

        {variants.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={selectedVariantId === "all" ? "default" : "outline"}
              onClick={() => setSelectedVariantId("all")}
            >
              All Sizes ({movements.length})
            </Button>
            {variants.map((variant) => {
              const count = movements.filter(
                (m) => m.variant_id === variant.id
              ).length;
              return (
                <Button
                  key={variant.id}
                  type="button"
                  size="sm"
                  variant={
                    selectedVariantId === variant.id ? "default" : "outline"
                  }
                  onClick={() => setSelectedVariantId(variant.id)}
                >
                  {variant.name} ({count})
                </Button>
              );
            })}
          </div>
        )}
      </CardHeader>

      <CardContent>
        {filteredMovements.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            No stock movements recorded for this selection yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Variant / SKU</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Before → After</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMovements.map((mov) => (
                  <TableRow key={mov.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(mov.created_at).toLocaleString("en-BD", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell>
                      {mov.product_variants ? (
                        <div>
                          <p className="font-medium text-foreground">
                            {mov.product_variants.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {mov.product_variants.sku}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Base Product
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          "capitalize",
                          MOVEMENT_BADGES[mov.movement_type]
                        )}
                      >
                        {mov.movement_type}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "font-mono font-semibold",
                        mov.quantity_change > 0
                          ? "text-emerald-700"
                          : "text-destructive"
                      )}
                    >
                      {mov.quantity_change > 0
                        ? `+${mov.quantity_change}`
                        : mov.quantity_change}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {mov.previous_stock} → <strong>{mov.new_stock}</strong>
                    </TableCell>
                    <TableCell className="max-w-xs text-sm text-foreground">
                      {mov.reason}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {mov.profiles?.full_name || mov.profiles?.email || "System"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}