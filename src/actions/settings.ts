"use server";

import { revalidatePath } from "next/cache";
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

    revalidatePath("/admin/settings");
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

    if (parsed.data.role !== "admin") {
      const { count } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");

      const { data: target } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", parsed.data.user_id)
        .single();

      if (target?.role === "admin" && (count ?? 0) <= 1) {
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

    revalidatePath("/admin/staff");
    revalidatePath("/admin/settings");
    revalidatePath("/admin/customers");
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
