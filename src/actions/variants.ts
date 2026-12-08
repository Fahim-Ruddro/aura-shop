"use server";

import { revalidatePath } from "next/cache";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { variantSchema, type VariantFormValues } from "@/lib/validations/catalog";

export interface VariantActionResult {
  success?: boolean;
  error?: string;
}

export async function createVariantAction(
  productId: string,
  values: VariantFormValues
): Promise<VariantActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");
    if (!productId) {
      return { error: "Product ID is required." };
    }

    const parsed = variantSchema.safeParse(values);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid variant data." };
    }

    const supabase = await createClient();
    const { data: created, error } = await supabase
      .from("product_variants")
      .insert({
        product_id: productId,
        name: parsed.data.name,
        sku: parsed.data.sku,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        display_order: parsed.data.display_order,
        is_active: parsed.data.is_active,
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          error: "This SKU already exists on another item. Please enter a unique SKU.",
        };
      }
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "variant.create",
      entityType: "variant",
      entityId: created?.id,
      entityLabel: `${parsed.data.name} (${parsed.data.sku})`,
      summary: `Added size variant "${parsed.data.name}" (${parsed.data.sku})`,
      newValues: {
        name: parsed.data.name,
        sku: parsed.data.sku,
        price: parsed.data.price,
        stock: parsed.data.stock,
      },
    });

    revalidatePath(`/admin/products/${productId}/edit`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create variant.",
    };
  }
}

export async function updateVariantAction(
  variantId: string,
  productId: string,
  values: VariantFormValues
): Promise<VariantActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");
    if (!variantId || !productId) {
      return { error: "Variant ID and Product ID are required." };
    }

    const parsed = variantSchema.safeParse(values);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid variant data." };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("product_variants")
      .select("name, sku, price, sale_price, stock, is_active")
      .eq("id", variantId)
      .maybeSingle();

    const { error } = await supabase
      .from("product_variants")
      .update({
        name: parsed.data.name,
        sku: parsed.data.sku,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        display_order: parsed.data.display_order,
        is_active: parsed.data.is_active,
      })
      .eq("id", variantId)
      .eq("product_id", productId);

    if (error) {
      if (error.code === "23505") {
        return {
          error: "This SKU already exists on another item. Please enter a unique SKU.",
        };
      }
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "variant.update",
      entityType: "variant",
      entityId: variantId,
      entityLabel: `${parsed.data.name} (${parsed.data.sku})`,
      summary: `Updated size variant "${parsed.data.name}" (${parsed.data.sku})`,
      oldValues: before ?? null,
      newValues: {
        name: parsed.data.name,
        sku: parsed.data.sku,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        is_active: parsed.data.is_active,
      },
    });

    revalidatePath(`/admin/products/${productId}/edit`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update variant.",
    };
  }
}

export async function deleteVariantAction(
  variantId: string,
  productId: string
): Promise<VariantActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");
    if (!variantId || !productId) {
      return { error: "Variant ID and Product ID are required." };
    }

    const supabase = await createClient();

    const { count: variantCount } = await supabase
      .from("product_variants")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId);

    if ((variantCount ?? 0) <= 1) {
      return {
        error:
          "Every product must have at least one variant. Add another size before removing this one.",
      };
    }

    const { data: before } = await supabase
      .from("product_variants")
      .select("name, sku, price, stock")
      .eq("id", variantId)
      .maybeSingle();

    const { error } = await supabase
      .from("product_variants")
      .delete()
      .eq("id", variantId)
      .eq("product_id", productId);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "variant.delete",
      entityType: "variant",
      entityId: variantId,
      entityLabel: before ? `${before.name} (${before.sku})` : variantId,
      summary: `Removed size variant "${before?.name ?? variantId}"`,
      oldValues: before ?? null,
    });

    revalidatePath(`/admin/products/${productId}/edit`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to delete variant.",
    };
  }
}