"use server";

import { revalidatePath } from "next/cache";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { parseProductImportCsv } from "@/lib/csv/product-csv";
import { createClient } from "@/lib/supabase/server";
import {
  parseTagsInput,
  productSchema,
  type ProductFormValues,
} from "@/lib/validations/catalog";

export interface ProductActionResult {
  success?: boolean;
  productId?: string;
  error?: string;
}

export interface BulkProductArchiveResult {
  success?: boolean;
  archivedCount?: number;
  error?: string;
}

export interface CsvProductImportResult {
  success?: boolean;
  createdCount?: number;
  updatedCount?: number;
  rowErrors?: string[];
  error?: string;
}

export async function createProductAction(
  values: ProductFormValues
): Promise<ProductActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");

    const parsed = productSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid product data.",
      };
    }

    const supabase = await createClient();
    const tags = parseTagsInput(parsed.data.tags_input);
    const cleanImageUrl = parsed.data.image_url || null;

    const { data: createdProduct, error } = await supabase
      .from("products")
      .insert({
        name: parsed.data.name,
        slug: parsed.data.slug,
        short_description: parsed.data.short_description,
        full_description: parsed.data.full_description,
        category_id: parsed.data.category_id,
        brand: parsed.data.brand,
        country_of_origin: parsed.data.country_of_origin,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        image_url: cleanImageUrl,
        status: parsed.data.status,
        tags,
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          error:
            "A product with this slug already exists. Please use a unique slug.",
        };
      }
      return { error: error.message };
    }

    if (createdProduct?.id && cleanImageUrl) {
      await supabase.from("product_images").insert({
        product_id: createdProduct.id,
        image_url: cleanImageUrl,
        alt_text: parsed.data.name,
        is_primary: true,
        display_order: 1,
      });
    }

    await logAdminActivity({
      actor,
      actionType: "product.create",
      entityType: "product",
      entityId: createdProduct?.id,
      entityLabel: parsed.data.name,
      summary: `Created product "${parsed.data.name}" (${parsed.data.status})`,
      newValues: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        status: parsed.data.status,
      },
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true, productId: createdProduct?.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create product.",
    };
  }
}

export async function updateProductAction(
  id: string,
  values: ProductFormValues
): Promise<ProductActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");

    if (!id) {
      return { error: "Product ID is required." };
    }

    const parsed = productSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid product data.",
      };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("products")
      .select("name, price, sale_price, stock, status, category_id")
      .eq("id", id)
      .maybeSingle();

    const tags = parseTagsInput(parsed.data.tags_input);

    const { error } = await supabase
      .from("products")
      .update({
        name: parsed.data.name,
        slug: parsed.data.slug,
        short_description: parsed.data.short_description,
        full_description: parsed.data.full_description,
        category_id: parsed.data.category_id,
        brand: parsed.data.brand,
        country_of_origin: parsed.data.country_of_origin,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        image_url: parsed.data.image_url || null,
        status: parsed.data.status,
        tags,
      })
      .eq("id", id);

    if (error) {
      if (error.code === "23505") {
        return {
          error:
            "A product with this slug already exists. Please use a unique slug.",
        };
      }
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "product.update",
      entityType: "product",
      entityId: id,
      entityLabel: parsed.data.name,
      summary: `Updated product "${parsed.data.name}"`,
      oldValues: before ?? null,
      newValues: {
        name: parsed.data.name,
        price: parsed.data.price,
        sale_price: parsed.data.sale_price,
        stock: parsed.data.stock,
        status: parsed.data.status,
        category_id: parsed.data.category_id,
      },
    });

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${id}/edit`);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true, productId: id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update product.",
    };
  }
}

export async function archiveProductAction(
  id: string
): Promise<ProductActionResult> {
  try {
    const actor = await requireSectionWriteAccess("products");

    if (!id) {
      return { error: "Product ID is required." };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("products")
      .select("name, status")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", id);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "product.archive",
      entityType: "product",
      entityId: id,
      entityLabel: before?.name ?? id,
      summary: `Archived product "${before?.name ?? id}"`,
      oldValues: { status: before?.status ?? "active" },
      newValues: { status: "archived" },
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to archive product.",
    };
  }
}

export async function bulkArchiveProductsAction(
  productIds: string[]
): Promise<BulkProductArchiveResult> {
  try {
    const actor = await requireSectionWriteAccess("products");
    const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { error: "Select at least one product to archive." };
    }

    const supabase = await createClient();
    const { data: targets } = await supabase
      .from("products")
      .select("id, name, status")
      .in("id", uniqueIds)
      .neq("status", "archived");

    const eligible = targets ?? [];
    if (eligible.length === 0) {
      return { error: "Selected products are already archived." };
    }

    const { error } = await supabase
      .from("products")
      .update({ status: "archived" })
      .in(
        "id",
        eligible.map((p) => p.id)
      );

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "product.bulk_archive",
      entityType: "product",
      entityLabel: `${eligible.length} products archived`,
      summary: `Bulk archived ${eligible.length} product(s): ${eligible.map((p) => p.name).join(", ")}`,
      newValues: {
        status: "archived",
        products: eligible.map((p) => p.name),
      },
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");

    return { success: true, archivedCount: eligible.length };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to archive selected products.",
    };
  }
}

export async function importProductsCsvAction(
  csvText: string
): Promise<CsvProductImportResult> {
  try {
    const actor = await requireSectionWriteAccess("products");
    const { rows, errors } = parseProductImportCsv(csvText);

    if (rows.length === 0) {
      return {
        error: errors[0] ?? "No valid product rows found in CSV.",
        rowErrors: errors,
      };
    }

    const supabase = await createClient();
    const { data: categoriesData } = await supabase
      .from("categories")
      .select("id, name, slug")
      .order("display_order", { ascending: true });

    const categories = categoriesData ?? [];
    if (categories.length === 0) {
      return {
        error: "Create at least one category before importing products.",
      };
    }

    const fallbackCategoryId = categories[0].id;
    let createdCount = 0;
    let updatedCount = 0;
    const rowErrors = [...errors];

    for (const row of rows) {
      const catNeedle = row.category.toLowerCase();
      const matchedCat = catNeedle
        ? categories.find(
            (c) =>
              c.slug.toLowerCase() === catNeedle ||
              c.name.toLowerCase() === catNeedle
          )
        : null;

      const parsed = productSchema.safeParse({
        name: row.name,
        slug: row.slug,
        short_description: row.short_description,
        full_description: row.full_description,
        category_id: matchedCat?.id ?? fallbackCategoryId,
        brand: row.brand,
        country_of_origin: row.country_of_origin,
        price: row.price,
        sale_price: row.sale_price,
        stock: row.stock,
        image_url: row.image_url,
        status: row.status,
        tags_input: row.tags_input,
      });

      if (!parsed.success) {
        rowErrors.push(
          `Row ${row.rowNumber} (${row.name}): ${parsed.error.issues[0]?.message ?? "Validation failed"}`
        );
        continue;
      }

      const tags = parseTagsInput(parsed.data.tags_input);
      const cleanImageUrl = parsed.data.image_url || null;

      const { data: existing } = await supabase
        .from("products")
        .select("id")
        .eq("slug", parsed.data.slug)
        .maybeSingle();

      if (existing?.id) {
        const { error: updateErr } = await supabase
          .from("products")
          .update({
            name: parsed.data.name,
            short_description: parsed.data.short_description,
            full_description: parsed.data.full_description,
            category_id: parsed.data.category_id,
            brand: parsed.data.brand,
            country_of_origin: parsed.data.country_of_origin,
            price: parsed.data.price,
            sale_price: parsed.data.sale_price,
            stock: parsed.data.stock,
            ...(cleanImageUrl ? { image_url: cleanImageUrl } : {}),
            status: parsed.data.status,
            tags,
          })
          .eq("id", existing.id);

        if (updateErr) {
          rowErrors.push(
            `Row ${row.rowNumber} (${row.name}): ${updateErr.message}`
          );
        } else {
          updatedCount += 1;
        }
      } else {
        const { data: created, error: insertErr } = await supabase
          .from("products")
          .insert({
            name: parsed.data.name,
            slug: parsed.data.slug,
            short_description: parsed.data.short_description,
            full_description: parsed.data.full_description,
            category_id: parsed.data.category_id,
            brand: parsed.data.brand,
            country_of_origin: parsed.data.country_of_origin,
            price: parsed.data.price,
            sale_price: parsed.data.sale_price,
            stock: parsed.data.stock,
            image_url: cleanImageUrl,
            status: parsed.data.status,
            tags,
          })
          .select("id")
          .single();

        if (insertErr) {
          rowErrors.push(
            `Row ${row.rowNumber} (${row.name}): ${insertErr.message}`
          );
        } else {
          createdCount += 1;
          if (created?.id && cleanImageUrl) {
            await supabase.from("product_images").insert({
              product_id: created.id,
              image_url: cleanImageUrl,
              alt_text: parsed.data.name,
              is_primary: true,
              display_order: 1,
            });
          }
        }
      }
    }

    if (createdCount === 0 && updatedCount === 0) {
      return {
        error: rowErrors[0] ?? "No products could be imported.",
        rowErrors,
      };
    }

    await logAdminActivity({
      actor,
      actionType: "product.csv_import",
      entityType: "product",
      entityLabel: `CSV Import (${createdCount} created, ${updatedCount} updated)`,
      summary: `Imported products from CSV: ${createdCount} created, ${updatedCount} updated`,
      newValues: {
        created_count: createdCount,
        updated_count: updatedCount,
        error_count: rowErrors.length,
      },
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");

    return {
      success: true,
      createdCount,
      updatedCount,
      rowErrors,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to import CSV file.",
    };
  }
}