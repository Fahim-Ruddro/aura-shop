"use server";

import { revalidatePath } from "next/cache";
import { logAdminActivity } from "@/lib/audit/activity-log";
import { requireSectionWriteAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  couponFormSchema,
  type CouponFormInput,
} from "@/lib/validations/coupons";

export interface CouponActionResult {
  success?: boolean;
  error?: string;
}

export interface ValidateCouponResult {
  valid: boolean;
  code?: string;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  discountAmount?: number;
  error?: string;
}

export async function createCouponAction(
  values: CouponFormInput
): Promise<CouponActionResult> {
  try {
    const actor = await requireSectionWriteAccess("coupons");
    const parsed = couponFormSchema.safeParse(values);

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid coupon details.",
      };
    }

    const supabase = await createClient();
    const { data: created, error } = await supabase
      .from("coupons")
      .insert({
        ...parsed.data,
        created_by: actor.id,
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return { error: `Coupon code "${parsed.data.code}" already exists.` };
      }
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "coupon.create",
      entityType: "coupon",
      entityId: created?.id,
      entityLabel: parsed.data.code,
      summary: `Created coupon "${parsed.data.code}" (${parsed.data.discount_type}: ${parsed.data.discount_value})`,
      newValues: {
        code: parsed.data.code,
        discount_type: parsed.data.discount_type,
        discount_value: parsed.data.discount_value,
        min_order_amount: parsed.data.min_order_amount,
        is_active: parsed.data.is_active,
      },
    });

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/activity-log");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create coupon.",
    };
  }
}

export async function updateCouponAction(
  couponId: string,
  values: CouponFormInput
): Promise<CouponActionResult> {
  try {
    const actor = await requireSectionWriteAccess("coupons");
    const parsed = couponFormSchema.safeParse(values);

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid coupon details.",
      };
    }

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("coupons")
      .select("code, discount_type, discount_value, min_order_amount, max_discount_amount, is_active")
      .eq("id", couponId)
      .maybeSingle();

    const { error } = await supabase
      .from("coupons")
      .update(parsed.data)
      .eq("id", couponId);

    if (error) {
      if (error.code === "23505") {
        return { error: `Coupon code "${parsed.data.code}" already exists.` };
      }
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "coupon.update",
      entityType: "coupon",
      entityId: couponId,
      entityLabel: parsed.data.code,
      summary: `Updated coupon "${parsed.data.code}"`,
      oldValues: before ?? null,
      newValues: {
        code: parsed.data.code,
        discount_type: parsed.data.discount_type,
        discount_value: parsed.data.discount_value,
        min_order_amount: parsed.data.min_order_amount,
        max_discount_amount: parsed.data.max_discount_amount,
        is_active: parsed.data.is_active,
      },
    });

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/activity-log");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update coupon.",
    };
  }
}

export async function toggleCouponStatusAction(
  couponId: string,
  isActive: boolean
): Promise<CouponActionResult> {
  try {
    const actor = await requireSectionWriteAccess("coupons");

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("coupons")
      .select("code, is_active")
      .eq("id", couponId)
      .maybeSingle();

    const { error } = await supabase
      .from("coupons")
      .update({ is_active: isActive })
      .eq("id", couponId);

    if (error) {
      return { error: error.message };
    }

    await logAdminActivity({
      actor,
      actionType: "coupon.toggle",
      entityType: "coupon",
      entityId: couponId,
      entityLabel: before?.code ?? couponId,
      summary: `${isActive ? "Enabled" : "Disabled"} coupon "${before?.code ?? couponId}"`,
      oldValues: { is_active: before?.is_active ?? !isActive },
      newValues: { is_active: isActive },
    });

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/activity-log");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to toggle coupon status.",
    };
  }
}

export async function validateCheckoutCouponAction(
  code: string,
  subtotal: number
): Promise<ValidateCouponResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { valid: false, error: "Please sign in to apply a coupon." };
    }

    const { data, error } = await supabase.rpc(
      "validate_coupon_for_checkout",
      {
        p_code: code.trim(),
        p_subtotal: subtotal,
      }
    );

    if (error) {
      return { valid: false, error: error.message };
    }

    const result = data as {
      valid?: boolean;
      code?: string;
      discount_type?: "percentage" | "fixed";
      discount_value?: number;
      discount_amount?: number;
      error?: string;
    };

    if (!result?.valid) {
      return {
        valid: false,
        error: result?.error ?? "Coupon code could not be applied.",
      };
    }

    return {
      valid: true,
      code: result.code,
      discountType: result.discount_type,
      discountValue: Number(result.discount_value ?? 0),
      discountAmount: Number(result.discount_amount ?? 0),
    };
  } catch (err) {
    return {
      valid: false,
      error:
        err instanceof Error ? err.message : "Unable to validate coupon.",
    };
  }
}
