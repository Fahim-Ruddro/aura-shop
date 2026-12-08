"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const bannerSchema = z.object({
  badge_text: z.string().trim().max(80).default("100% Authentic Bangladesh Origin"),
  title: z.string().trim().min(3, "Banner headline is required.").max(160),
  subtitle: z.string().trim().max(400).default(""),
  cta_label: z.string().trim().min(1, "Primary button label is required.").max(60),
  cta_href: z.string().trim().min(1, "Primary button link is required.").max(200),
  secondary_cta_label: z.string().trim().max(60).default(""),
  secondary_cta_href: z.string().trim().max(200).default(""),
  image_url: z.string().trim().max(500).nullable().optional(),
  display_order: z.coerce.number().int().min(1).max(100).default(1),
  is_active: z.boolean().default(true),
});

export type BannerFormInput = z.infer<typeof bannerSchema>;

export interface BannerActionResult {
  success?: boolean;
  error?: string;
}

export async function createBannerAction(
  values: BannerFormInput
): Promise<BannerActionResult> {
  try {
    const actor = await requireSectionWriteAccess("banners");
    const parsed = bannerSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid banner details.",
      };
    }

    const supabase = await createClient();
    const { data: created, error } = await supabase
      .from("home_banners")
      .insert({
        ...parsed.data,
        image_url: parsed.data.image_url || null,
      })
      .select("id")
      .single();

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "banner.create",
      entityType: "banner",
      entityId: created?.id,
      entityLabel: parsed.data.title,
      summary: `Created home banner "${parsed.data.title}"`,
      newValues: {
        title: parsed.data.title,
        cta_href: parsed.data.cta_href,
        display_order: parsed.data.display_order,
        is_active: parsed.data.is_active,
      },
    });

    revalidatePath("/admin/banners");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create banner.",
    };
  }
}

export async function updateBannerAction(
  bannerId: string,
  values: BannerFormInput
): Promise<BannerActionResult> {
  try {
    const actor = await requireSectionWriteAccess("banners");
    const parsed = bannerSchema.safeParse(values);
    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid banner details.",
      };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("home_banners")
      .select("title, cta_href, display_order, is_active")
      .eq("id", bannerId)
      .maybeSingle();

    const { error } = await supabase
      .from("home_banners")
      .update({
        ...parsed.data,
        image_url: parsed.data.image_url || null,
      })
      .eq("id", bannerId);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "banner.update",
      entityType: "banner",
      entityId: bannerId,
      entityLabel: parsed.data.title,
      summary: `Updated home banner "${parsed.data.title}"`,
      oldValues: before ?? null,
      newValues: {
        title: parsed.data.title,
        cta_href: parsed.data.cta_href,
        display_order: parsed.data.display_order,
        is_active: parsed.data.is_active,
      },
    });

    revalidatePath("/admin/banners");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update banner.",
    };
  }
}

export async function toggleBannerActiveAction(
  bannerId: string,
  isActive: boolean
): Promise<BannerActionResult> {
  try {
    const actor = await requireSectionWriteAccess("banners");
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("home_banners")
      .select("title, is_active")
      .eq("id", bannerId)
      .maybeSingle();

    const { error } = await supabase
      .from("home_banners")
      .update({ is_active: isActive })
      .eq("id", bannerId);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "banner.toggle",
      entityType: "banner",
      entityId: bannerId,
      entityLabel: before?.title ?? bannerId,
      summary: `${isActive ? "Activated" : "Hidden"} home banner "${before?.title ?? bannerId}"`,
      oldValues: { is_active: before?.is_active ?? !isActive },
      newValues: { is_active: isActive },
    });

    revalidatePath("/admin/banners");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to toggle banner status.",
    };
  }
}

export async function deleteBannerAction(
  bannerId: string
): Promise<BannerActionResult> {
  try {
    const actor = await requireSectionWriteAccess("banners");
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("home_banners")
      .select("title")
      .eq("id", bannerId)
      .maybeSingle();

    const { error } = await supabase
      .from("home_banners")
      .delete()
      .eq("id", bannerId);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "banner.delete",
      entityType: "banner",
      entityId: bannerId,
      entityLabel: before?.title ?? bannerId,
      summary: `Deleted home banner "${before?.title ?? bannerId}"`,
    });

    revalidatePath("/admin/banners");
    revalidatePath("/admin/activity-log");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to delete banner.",
    };
  }
}