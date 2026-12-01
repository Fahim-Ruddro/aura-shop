import { createClient } from "@/lib/supabase/server";
import type {
  CartItemRecord,
  OrderFullDetails,
  OrderWithItemCount,
  SavedAddress,
  WishlistItemRecord,
} from "@/types/database";

export async function getUserCartItems(
  userId: string
): Promise<CartItemRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      "*, products(*, categories(id, name, slug, is_active), product_variants(*)), product_variants(*)"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Failed to load user cart items:", error.message);
    return [];
  }

  return (data ?? []) as CartItemRecord[];
}

export async function getUserSavedAddresses(
  userId: string
): Promise<SavedAddress[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to load saved addresses:", error.message);
    return [];
  }

  return (data ?? []) as SavedAddress[];
}

export async function getUserOrders(
  userId: string
): Promise<OrderWithItemCount[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(quantity)")
    .eq("customer_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to load customer orders:", error.message);
    return [];
  }

  return (data ?? []) as OrderWithItemCount[];
}

export async function getUserOrderDetails(
  userId: string,
  orderId: string
): Promise<OrderFullDetails | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, order_items(*), order_status_history(*, profiles(full_name, email))"
    )
    .eq("id", orderId)
    .eq("customer_id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const order = data as OrderFullDetails;
  order.order_notes = [];
  order.order_status_history = [...(order.order_status_history ?? [])].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return order;
}

export async function getUserWishlist(
  userId: string
): Promise<WishlistItemRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlist_items")
    .select(
      "*, products(*, categories(id, name, slug, is_active), product_variants(*), product_images(*))"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to load wishlist:", error.message);
    return [];
  }

  return (data ?? []) as WishlistItemRecord[];
}