"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  savedAddressSchema,
  type SavedAddressFormValues,
} from "@/lib/validations/orders";

export interface AddressActionResult {
  success?: boolean;
  addressId?: string;
  error?: string;
}

export async function createSavedAddressAction(
  values: SavedAddressFormValues
): Promise<AddressActionResult> {
  const parsed = savedAddressSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid address details.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in to save an address." };
  }

  if (parsed.data.is_default) {
    await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", user.id);
  }

  const { data, error } = await supabase
    .from("addresses")
    .insert({
      user_id: user.id,
      label: parsed.data.label,
      full_name: parsed.data.full_name,
      phone: parsed.data.phone,
      address_line: parsed.data.address_line,
      city: parsed.data.city,
      area: parsed.data.area,
      delivery_zone: parsed.data.delivery_zone,
      is_default: parsed.data.is_default,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true, addressId: data.id };
}

export async function updateSavedAddressAction(
  addressId: string,
  values: SavedAddressFormValues
): Promise<AddressActionResult> {
  const parsed = savedAddressSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid address details.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in to update your address." };
  }

  if (parsed.data.is_default) {
    await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", user.id);
  }

  const { error } = await supabase
    .from("addresses")
    .update({
      label: parsed.data.label,
      full_name: parsed.data.full_name,
      phone: parsed.data.phone,
      address_line: parsed.data.address_line,
      city: parsed.data.city,
      area: parsed.data.area,
      delivery_zone: parsed.data.delivery_zone,
      is_default: parsed.data.is_default,
    })
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true, addressId };
}

export async function setDefaultAddressAction(
  addressId: string
): Promise<AddressActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in." };
  }

  await supabase
    .from("addresses")
    .update({ is_default: false })
    .eq("user_id", user.id);

  const { error } = await supabase
    .from("addresses")
    .update({ is_default: true })
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}

export async function deleteSavedAddressAction(
  addressId: string
): Promise<AddressActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in." };
  }

  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}