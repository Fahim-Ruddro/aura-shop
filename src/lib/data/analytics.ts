import { SHOP_CONFIG } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityLogEntry,
  DashboardMetrics,
  Order,
  SalesReportData,
} from "@/types/database";

export interface LowStockDashboardRow {
  id: string;
  productId: string;
  productName: string;
  variantName: string | null;
  sku: string;
  stock: number;
}

export async function getAdminDashboardData(): Promise<{
  metrics: DashboardMetrics;
  recentOrders: Order[];
  lowStockRows: LowStockDashboardRow[];
}> {
  const supabase = await createClient();

  const [
    { data: rpcMetrics },
    { data: recentOrdersData },
    { data: lowVariantsData },
    { data: lowProductsData },
  ] = await Promise.all([
    supabase.rpc("get_admin_dashboard_metrics"),
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("product_variants")
      .select("id, product_id, name, sku, stock, products!inner(name, status)")
      .eq("is_active", true)
      .eq("products.status", "active")
      .lte("stock", SHOP_CONFIG.lowStockThreshold)
      .order("stock", { ascending: true })
      .limit(10),
    supabase
      .from("products")
      .select("id, name, slug, stock")
      .eq("status", "active")
      .lte("stock", SHOP_CONFIG.lowStockThreshold)
      .order("stock", { ascending: true })
      .limit(10),
  ]);

  const metrics: DashboardMetrics = (rpcMetrics as DashboardMetrics) ?? {
    todays_orders: 0,
    todays_sales: 0,
    pending_orders: 0,
    low_stock_items: 0,
    new_customers_week: 0,
    sales_last_30_days: [],
    orders_by_status: [],
  };

  const variantRows: LowStockDashboardRow[] = (lowVariantsData ?? []).map(
    (v) => {
      const prod = Array.isArray(v.products) ? v.products[0] : v.products;
      return {
        id: v.id,
        productId: v.product_id,
        productName: prod?.name ?? "Product",
        variantName: v.name,
        sku: v.sku,
        stock: v.stock,
      };
    }
  );

  const productsWithLowVariants = new Set(
    variantRows.map((row) => row.productId)
  );

  const standaloneRows: LowStockDashboardRow[] = (lowProductsData ?? [])
    .filter((p) => !productsWithLowVariants.has(p.id))
    .map((p) => ({
      id: p.id,
      productId: p.id,
      productName: p.name,
      variantName: null,
      sku: p.slug.toUpperCase(),
      stock: p.stock,
    }));

  const lowStockRows = [...variantRows, ...standaloneRows]
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 10);

  return {
    metrics,
    recentOrders: (recentOrdersData ?? []) as Order[],
    lowStockRows,
  };
}

export async function getAdminSalesReport(
  startDate: string,
  endDate: string
): Promise<SalesReportData> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_admin_sales_report", {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  return (
    (data as SalesReportData) ?? {
      start_date: startDate,
      end_date: endDate,
      total_orders: 0,
      valid_orders: 0,
      gross_sales: 0,
      total_discounts: 0,
      delivery_collected: 0,
      average_order_value: 0,
      daily_sales: [],
      top_by_quantity: [],
      top_by_revenue: [],
      sales_by_category: [],
    }
  );
}

export async function getAdminActivityLogs(filters: {
  actorId?: string;
  entityType?: string;
  startDate?: string;
  endDate?: string;
}): Promise<ActivityLogEntry[]> {
  const supabase = await createClient();

  let query = supabase
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filters.actorId) {
    query = query.eq("actor_id", filters.actorId);
  }
  if (filters.entityType) {
    query = query.eq("entity_type", filters.entityType);
  }
  if (filters.startDate) {
    query = query.gte("created_at", `${filters.startDate}T00:00:00+06:00`);
  }
  if (filters.endDate) {
    query = query.lte("created_at", `${filters.endDate}T23:59:59+06:00`);
  }

  const { data } = await query;
  return (data ?? []) as ActivityLogEntry[];
}
