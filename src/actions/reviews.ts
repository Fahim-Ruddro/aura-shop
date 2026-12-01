"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { productReviewSchema } from "@/lib/validations/orders";

export interface ReviewActionResult {
  error?: string;
  success?: string;
}

export async function submitProductReviewAction(
  formData: FormData
): Promise<ReviewActionResult> {
  const parsed = productReviewSchema.safeParse({
    product_id: formData.get("product_id"),
    rating: Number(formData.get("rating")),
    title: formData.get("title") || "",
    comment: formData.get("comment"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Please complete your review details.",
    };
  }

  const slug = String(formData.get("slug") ?? "").trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please sign in to submit a product review." };
  }

  const { error } = await supabase.from("product_reviews").insert({
    product_id: parsed.data.product_id,
    user_id: user.id,
    rating: parsed.data.rating,
    title: parsed.data.title ?? "",
    comment: parsed.data.comment,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "You have already reviewed this product." };
    }
    if (error.code === "42501") {
      return {
        error:
          "Only verified buyers whose order is paid or delivered can review this product.",
      };
    }
    return { error: error.message };
  }

  if (slug) {
    revalidatePath(`/products/${slug}`);
  }

  return { success: "Thank you! Your verified review has been published." };
}