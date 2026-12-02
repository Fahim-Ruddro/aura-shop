"use server";

import { revalidatePath } from "next/cache";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  stockAdjustmentSchema,
  type StockAdjustmentValues,
} from "@/lib/validations/catalog";

export interface InventoryActionResult {
  success?: boolean;
  error?: string;
}

export async function adjustStockAction(
  values: StockAdjustmentValues
): Promise<InventoryActionResult> {
  try {
    const actor = await requireSectionWriteAccess("inventory");

    const parsed = stockAdjustmentSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid stock adjustment data.",
      };
    }

    const supabase = await createClient();

    let itemLabel = parsed.data.product_id;
    let previousStock = 0;

    if (parsed.data.variant_id) {
      const { data: variant } = await supabase
        .from("product_variants")
        .select("name, sku, stock, products(name)")
        .eq("id", parsed.data.variant_id)
        .maybeSingle();
      if (variant) {
        const prod = Array.isArray(variant.products)
          ? variant.products[0]
          : variant.products;
        itemLabel = `${prod?.name ?? "Product"} — ${variant.name} (${variant.sku})`;
        previousStock = variant.stock;
      }
    } else {
      const { data: prod } = await supabase
        .from("products")
        .select("name, stock")
        .eq("id", parsed.data.product_id)
        .maybeSingle();
      if (prod) {
        itemLabel = prod.name;
        previousStock = prod.stock;
      }
    }

    const { error } = await supabase.rpc("record_stock_adjustment", {
      p_product_id: parsed.data.product_id,
      p_variant_id: parsed.data.variant_id,
      p_movement_type: parsed.data.movement_type,
      p_quantity_change: parsed.data.quantity_change,
      p_reason: parsed.data.reason,
    });

    if (error) {
      return { error: error.message };
    }

    const newStock = previousStock + parsed.data.quantity_change;
    const sign = parsed.data.quantity_change > 0 ? "+" : "";

    await logAdminActivity({
      actor,
      actionType: "stock.adjust",
      entityType: "stock",
      entityId: parsed.data.variant_id ?? parsed.data.product_id,
      entityLabel: itemLabel,
      summary: `Adjusted stock (${sign}${parsed.data.quantity_change}) for ${itemLabel} [${parsed.data.movement_type}]`,
      oldValues: { stock: previousStock },
      newValues: {
        stock: newStock,
        change: parsed.data.quantity_change,
        movement_type: parsed.data.movement_type,
        reason: parsed.data.reason,
      },
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${parsed.data.product_id}/edit`);
    revalidatePath("/admin/activity-log");
    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to adjust stock.",
    };
  }
}
