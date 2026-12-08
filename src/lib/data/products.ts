import { createClient } from "@/lib/supabase/server";
import { SHOP_CONFIG } from "@/lib/config";
import type {
  Category,
  ProductReview,
  ProductWithCategory,
} from "@/types/database";

export interface CatalogSearchParams {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: "newest" | "price_asc" | "price_desc";
  page?: number;
  pageSize?: number;
}

interface ProductReviewRpcRow {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string;
  comment: string;
  created_at: string;
  updated_at: string;
  author_full_name: string | null;
}

export async function getActiveCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Failed to fetch active categories:", error.message);
    return [];
  }

  return (data ?? []) as Category[];
}

export async function getCategoryBySlug(
  slug: string
): Promise<Category | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("Failed to fetch category by slug:", error.message);
    return null;
  }

  return (data as Category) ?? null;
}

export async function getFeaturedProducts(
  limit = 6
): Promise<ProductWithCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active), product_variants(*), product_images(*)"
    )
    .eq("status", "active")
    .eq("is_featured", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to fetch featured products:", error.message);
    return [];
  }

  return (data ?? []) as ProductWithCategory[];
}

export async function getNewArrivals(
  limit = 8
): Promise<ProductWithCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active), product_variants(*), product_images(*)"
    )
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to fetch new arrivals:", error.message);
    return [];
  }

  return (data ?? []) as ProductWithCategory[];
}

export async function searchCatalogProducts(
  params: CatalogSearchParams
): Promise<{
  products: ProductWithCategory[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  const supabase = await createClient();
  const pageSize = params.pageSize ?? SHOP_CONFIG.pagination.catalogPageSize;
  const page =
    params.page && Number.isFinite(params.page) && params.page > 0
      ? Math.floor(params.page)
      : 1;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let categoryId: string | null = null;
  if (params.category) {
    const cat = await getCategoryBySlug(params.category);
    if (!cat) {
      return { products: [], totalCount: 0, page, pageSize };
    }
    categoryId = cat.id;
  }

  let query = supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active), product_variants(*), product_images(*)",
      { count: "exact" }
    )
    .eq("status", "active");

  if (params.q && params.q.trim()) {
    const safeTerm = params.q.replace(/[,%()]/g, " ").trim();
    query = query.or(
      `name.ilike.%${safeTerm}%,short_description.ilike.%${safeTerm}%,full_description.ilike.%${safeTerm}%`
    );
  }

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  if (
    typeof params.minPrice === "number" &&
    Number.isFinite(params.minPrice) &&
    params.minPrice >= 0
  ) {
    query = query.gte("price", params.minPrice);
  }

  if (
    typeof params.maxPrice === "number" &&
    Number.isFinite(params.maxPrice) &&
    params.maxPrice > 0
  ) {
    query = query.lte("price", params.maxPrice);
  }

  if (params.inStock) {
    query = query.gt("stock", 0);
  }

  if (params.sort === "price_asc") {
    query = query.order("price", { ascending: true });
  } else if (params.sort === "price_desc") {
    query = query.order("price", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    console.error("Failed to search products:", error.message);
    return { products: [], totalCount: 0, page, pageSize };
  }

  return {
    products: (data ?? []) as ProductWithCategory[],
    totalCount: count ?? 0,
    page,
    pageSize,
  };
}

export async function getProductBySlug(
  slug: string
): Promise<ProductWithCategory | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active), product_variants(*), product_images(*)"
    )
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    console.error("Failed to fetch product by slug:", error.message);
    return null;
  }

  return (data as ProductWithCategory) ?? null;
}

export async function getRelatedProducts(
  categoryId: string,
  excludeProductId: string,
  limit = 4
): Promise<ProductWithCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active), product_variants(*), product_images(*)"
    )
    .eq("status", "active")
    .eq("category_id", categoryId)
    .neq("id", excludeProductId)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to fetch related products:", error.message);
    return [];
  }

  return (data ?? []) as ProductWithCategory[];
}

export async function getProductReviews(
  productId: string
): Promise<ProductReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "get_product_reviews_with_author",
    { p_product_id: productId }
  );

  if (error) {
    console.error("Failed to fetch product reviews:", error.message);
    return [];
  }

  return ((data ?? []) as ProductReviewRpcRow[]).map(
    ({ author_full_name, ...review }) =>
      ({
        ...review,
        profiles: {
          full_name: author_full_name || "Verified Customer",
        },
      }) as ProductReview
  );
}

export async function canUserReviewProduct(
  userId: string | undefined,
  productId: string
): Promise<boolean> {
  if (!userId) return false;
  const supabase = await createClient();

  const { data: existingReview } = await supabase
    .from("product_reviews")
    .select("id")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .maybeSingle();

  if (existingReview) return false;

  const { data: purchase } = await supabase
    .from("orders")
    .select("id, order_items!inner(product_id)")
    .eq("customer_id", userId)
    .eq("order_items.product_id", productId)
    .or("status.eq.delivered,payment_status.eq.paid")
    .limit(1)
    .maybeSingle();

  return Boolean(purchase);
}