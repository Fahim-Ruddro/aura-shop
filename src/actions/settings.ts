"use server";

import { revalidatePath } from "next/cache";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireActionRole, requireSectionWriteAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  deliverySettingsSchema,
  updateStaffRoleSchema,
  type DeliverySettingsInput,
} from "@/lib/validations/settings";
import type { UserRole } from "@/types/database";

export interface SettingsActionResult {
  success?: boolean;
  error?: string;
}

export async function updateDeliverySettingsAction(
  values: DeliverySettingsInput
): Promise<SettingsActionResult> {
  try {
    const actor = await requireSectionWriteAccess("settings");
    const parsed = deliverySettingsSchema.safeParse(values);

    if (!parsed.success) {
      return {
        error:
          parsed.error.issues[0]?.message ?? "Invalid delivery settings.",
      };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("delivery_settings")
      .select("inside_dhaka_fee, outside_dhaka_fee, free_delivery_threshold")
      .eq("id", 1)
      .maybeSingle();

    const { error } = await supabase.from("delivery_settings").upsert({
      id: 1,
      inside_dhaka_fee: parsed.data.inside_dhaka_fee,
      outside_dhaka_fee: parsed.data.outside_dhaka_fee,
      free_delivery_threshold: parsed.data.free_delivery_threshold,
      updated_by: actor.id,
    });

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "settings.delivery_update",
      entityType: "settings",
      entityId: "delivery_settings",
      entityLabel: "Delivery Charges",
      summary: `Updated delivery fees (Dhaka: ৳${parsed.data.inside_dhaka_fee}, Outside: ৳${parsed.data.outside_dhaka_fee}, Free over: ৳${parsed.data.free_delivery_threshold})`,
      oldValues: before ?? null,
      newValues: {
        inside_dhaka_fee: parsed.data.inside_dhaka_fee,
        outside_dhaka_fee: parsed.data.outside_dhaka_fee,
        free_delivery_threshold: parsed.data.free_delivery_threshold,
      },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin/activity-log");
    revalidatePath("/checkout");
    revalidatePath("/cart");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to save delivery settings.",
    };
  }
}

export async function updateUserRoleAction(
  userId: string,
  nextRole: UserRole
): Promise<SettingsActionResult> {
  try {
    const actor = await requireActionRole(["admin"]);
    const parsed = updateStaffRoleSchema.safeParse({
      user_id: userId,
      role: nextRole,
    });

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid role update.",
      };
    }

    if (parsed.data.user_id === actor.id && parsed.data.role !== "admin") {
      return { error: "You cannot remove your own admin role." };
    }

    const supabase = await createClient();

    const { data: target } = await supabase
      .from("profiles")
      .select("full_name, email, role")
      .eq("id", parsed.data.user_id)
      .single();

    if (!target) {
      return { error: "User profile not found." };
    }

    if (parsed.data.role !== "admin" && target.role === "admin") {
      const { count } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");

      if ((count ?? 0) <= 1) {
        return { error: "At least one admin account must remain active." };
      }
    }

    const { error } = await supabase
      .from("profiles")
      .update({ role: parsed.data.role })
      .eq("id", parsed.data.user_id);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "role.update",
      entityType: "role",
      entityId: parsed.data.user_id,
      entityLabel: target.full_name || target.email,
      summary: `Changed role for ${target.email} from ${target.role} to ${parsed.data.role}`,
      oldValues: { role: target.role },
      newValues: { role: parsed.data.role },
    });

    revalidatePath("/admin/staff");
    revalidatePath("/admin/settings");
    revalidatePath("/admin/customers");
    revalidatePath("/admin/activity-log");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to update user role.",
    };
  }
}

export async function assignStaffByEmailAction(
  email: string,
  role: UserRole
): Promise<SettingsActionResult> {
  try {
    await requireActionRole(["admin"]);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      return { error: "Please enter a registered user's email address." };
    }

    const supabase = await createClient();
    const { data: target, error: findError } = await supabase
      .from("profiles")
      .select("id")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (findError || !target) {
      return {
        error:
          "No account found with that email. Ask the user to register first.",
      };
    }

    return updateUserRoleAction(target.id, role);
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to assign staff role.",
    };
  }
}
