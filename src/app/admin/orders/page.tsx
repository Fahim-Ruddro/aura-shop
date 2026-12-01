import { createClient } from "@/lib/supabase/server";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { SHOP_CONFIG } from "@/lib/config";
import type { OrderWithItemCount } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { OrdersTable } from "@/components/admin/orders/orders-table";

const PAGE_SIZE = SHOP_CONFIG.pagination.adminPageSize;
const VALID_ORDER_STATUSES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];
const VALID_PAYMENT_STATUSES = ["unpaid", "paid", "refunded"];
const VALID_PAYMENT_METHODS = ["cod", "online", "bkash", "nagad", "card"];

interface AdminOrdersPageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    payment?: string;
    method?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}

export default async function AdminOrdersPage({
  searchParams,
}: AdminOrdersPageProps) {
  const params = await searchParams;
  await requireAdminPageAccess("orders");

  const searchQuery = (params.q ?? "").trim();
  const statusFilter = VALID_ORDER_STATUSES.includes(params.status ?? "")
    ? (params.status as string)
    : "";
  const paymentFilter = VALID_PAYMENT_STATUSES.includes(params.payment ?? "")
    ? (params.payment as string)
    : "";
  const methodFilter = VALID_PAYMENT_METHODS.includes(params.method ?? "")
    ? (params.method as string)
    : "";
  const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(params.from ?? "")
    ? (params.from as string)
    : "";
  const dateTo = /^\d{4}-\d{2}-\d{2}$/.test(params.to ?? "")
    ? (params.to as string)
    : "";

  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const fromIdx = (page - 1) * PAGE_SIZE;
  const toIdx = fromIdx + PAGE_SIZE - 1;

  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select("*, order_items(quantity)", { count: "exact" })
    .order("created_at", { ascending: false });

  if (searchQuery) {
    const safeTerm = searchQuery.replace(/[,%()]/g, " ").trim();
    query = query.or(
      `order_number.ilike.%${safeTerm}%,customer_name.ilike.%${safeTerm}%,customer_phone.ilike.%${safeTerm}%,customer_email.ilike.%${safeTerm}%`
    );
  }

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  if (paymentFilter) {
    query = query.eq("payment_status", paymentFilter);
  }

  if (methodFilter) {
    query = query.eq("payment_method", methodFilter);
  }

  if (dateFrom) {
    query = query.gte("created_at", `${dateFrom}T00:00:00.000Z`);
  }

  if (dateTo) {
    query = query.lte("created_at", `${dateTo}T23:59:59.999Z`);
  }

  query = query.range(fromIdx, toIdx);

  const { data: ordersData, count, error } = await query;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
          <p className="text-sm text-muted-foreground">
            Track customer orders, manage fulfillment transitions, and generate
            printable invoices.
          </p>
        </div>
        <Badge variant="default">Order Management Enabled</Badge>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          Failed to load orders: {error.message}
        </div>
      ) : (
        <OrdersTable
          key={`${searchQuery}-${statusFilter}-${paymentFilter}-${methodFilter}-${dateFrom}-${dateTo}`}
          orders={(ordersData ?? []) as OrderWithItemCount[]}
          totalCount={count ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          paymentFilter={paymentFilter}
          methodFilter={methodFilter}
          dateFrom={dateFrom}
          dateTo={dateTo}
        />
      )}
    </div>
  );
}