"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const toggleWishlistSchema = z.object({
  product_id: z.string().uuid("Invalid product ID."),
  pathname: z.string().optional(),
});

export interface WishlistActionResult {
  error?: string;
  saved?: boolean;
}

export async function toggleWishlistAction(
  productId: string,
  pathname?: string
): Promise<WishlistActionResult> {
  const parsed = toggleWishlistSchema.safeParse({
    product_id: productId,
    pathname,
  });

  if (!parsed.success) {
    return { error: "Invalid product selection." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in to save items to your wishlist." };
  }

  const { data: existing } = await supabase
    .from("wishlist_items")
    .select("id")
    .eq("user_id", user.id)
    .eq("product_id", parsed.data.product_id)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("wishlist_items")
      .delete()
      .eq("id", existing.id);

    if (error) {
      return { error: error.message };
    }

    if (parsed.data.pathname) {
      revalidatePath(parsed.data.pathname);
    }
    revalidatePath("/account/wishlist");
    return { saved: false };
  }

  const { error } = await supabase.from("wishlist_items").insert({
    user_id: user.id,
    product_id: parsed.data.product_id,
  });

  if (error) {
    return { error: error.message };
  }

  if (parsed.data.pathname) {
    revalidatePath(parsed.data.pathname);
  }
  revalidatePath("/account/wishlist");
  return { saved: true };
}