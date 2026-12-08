export type UserRole = "customer" | "staff" | "manager" | "admin";

export type ProductStatus = "active" | "draft" | "archived";

export type StockMovementType =
  | "restock"
  | "damage"
  | "correction"
  | "return"
  | "order";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type PaymentStatus = "unpaid" | "paid" | "refunded";

export type PaymentMethod = "cod" | "online" | "bkash" | "nagad" | "card";

export type DeliveryZone = "inside_dhaka" | "outside_dhaka";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_blocked: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CategoryWithCount extends Category {
  product_count: number;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  brand: string;
  country_of_origin: string;
  price: number;
  sale_price: number | null;
  stock: number;
  image_url: string | null;
  status: ProductStatus;
  is_featured: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  sku: string;
  price: number;
  sale_price: number | null;
  stock: number;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string;
  is_primary: boolean;
  display_order: number;
  created_at: string;
}

export interface ProductWithCategory extends Product {
  categories: {
    id: string;
    name: string;
    slug: string;
    is_active: boolean;
  } | null;
  product_variants?: ProductVariant[];
  product_images?: ProductImage[];
}

export interface StockMovementWithDetails {
  id: string;
  product_id: string;
  variant_id: string | null;
  movement_type: StockMovementType;
  quantity_change: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  performed_by: string | null;
  created_at: string;
  products: {
    id: string;
    name: string;
    slug: string;
  } | null;
  product_variants: {
    id: string;
    name: string;
    sku: string;
  } | null;
  profiles: {
    full_name: string;
    email: string;
  } | null;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  delivery_city: string;
  delivery_area: string;
  delivery_zone: DeliveryZone;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  delivery_charge: number;
  total_amount: number;
  coupon_code: string | null;
  customer_note: string;
  stripe_session_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note: string;
  changed_by: string | null;
  created_at: string;
  profiles?: {
    full_name: string;
    email: string;
  } | null;
}

export interface OrderNoteEntry {
  id: string;
  order_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
  profiles?: {
    full_name: string;
    email: string;
  } | null;
}

export interface OrderWithItemCount extends Order {
  order_items: Array<{ quantity: number }>;
}

export interface OrderFullDetails extends Order {
  order_items: OrderItem[];
  order_status_history: OrderStatusHistoryEntry[];
  order_notes: OrderNoteEntry[];
}

export interface CartItemRecord {
  id: string;
  user_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  created_at: string;
  updated_at: string;
  products?: ProductWithCategory | null;
  product_variants?: ProductVariant | null;
}

export interface SavedAddress {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  area: string;
  delivery_zone: DeliveryZone;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface WishlistItemRecord {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  products?: ProductWithCategory | null;
}

export interface ProductReview {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string;
  comment: string;
  created_at: string;
  updated_at: string;
  profiles?: {
    full_name: string;
  } | null;
}

export type DiscountType = "percentage" | "fixed";

export interface Coupon {
  id: string;
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  starts_at: string | null;
  ends_at: string | null;
  total_usage_limit: number | null;
  per_customer_limit: number | null;
  used_count: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeliverySettings {
  id: number;
  inside_dhaka_fee: number;
  outside_dhaka_fee: number;
  free_delivery_threshold: number;
  updated_by: string | null;
  updated_at: string;
}

export type ActivityEntityType =
  | "product"
  | "variant"
  | "category"
  | "stock"
  | "order"
  | "coupon"
  | "settings"
  | "role"
  | "customer"
  | "banner";

export interface ActivityLogEntry {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  action_type: string;
  entity_type: ActivityEntityType;
  entity_id: string | null;
  entity_label: string;
  summary: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface DailySalesPoint {
  date: string;
  label: string;
  orders: number;
  sales: number;
}

export interface OrderStatusBreakdownPoint {
  status: OrderStatus;
  label: string;
  count: number;
}

export interface DashboardMetrics {
  todays_orders: number;
  todays_sales: number;
  pending_orders: number;
  low_stock_items: number;
  new_customers_week: number;
  sales_last_30_days: DailySalesPoint[];
  orders_by_status: OrderStatusBreakdownPoint[];
}

export interface ReportProductMetric {
  product_key: string;
  product_id: string | null;
  product_name: string;
  total_quantity: number;
  total_revenue: number;
}

export interface ReportCategoryMetric {
  category_name: string;
  units_sold: number;
  revenue: number;
}

export interface ReportDailyMetric {
  date: string;
  label: string;
  orders: number;
  valid_orders: number;
  revenue: number;
  discounts: number;
}

export interface SalesReportData {
  start_date: string;
  end_date: string;
  total_orders: number;
  valid_orders: number;
  gross_sales: number;
  total_discounts: number;
  delivery_collected: number;
  average_order_value: number;
  daily_sales: ReportDailyMetric[];
  top_by_quantity: ReportProductMetric[];
  top_by_revenue: ReportProductMetric[];
  sales_by_category: ReportCategoryMetric[];
}

export interface HomeBanner {
  id: string;
  badge_text: string;
  title: string;
  subtitle: string;
  cta_label: string;
  cta_href: string;
  secondary_cta_label: string;
  secondary_cta_href: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}