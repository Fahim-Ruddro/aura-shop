import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  ShieldAlert,
  ShoppingBag,
  UserPlus,
} from "lucide-react";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { getAdminDashboardData } from "@/lib/data/analytics";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardCharts } from "@/components/admin/dashboard/dashboard-charts";
import { ORDER_STATUS_STYLES } from "@/components/admin/orders/orders-table";

interface AdminDashboardPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AdminDashboardPage({
  searchParams,
}: AdminDashboardPageProps) {
  const params = await searchParams;
  const profile = await requireAdminPageAccess("dashboard");
  const { metrics, recentOrders, lowStockRows } = await getAdminDashboardData();

  return (
    <div className="space-y-6">
      {params.error === "forbidden" && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Restricted Section</p>
            <p>
              Your current role (<strong>{profile.role}</strong>) does not have
              permission to open that admin page.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {profile.full_name || profile.email}. Real-time metrics
            computed in PostgreSQL.
          </p>
        </div>

        <Badge className="bg-emerald-600 uppercase text-white hover:bg-emerald-600">
          Role: {profile.role}
        </Badge>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Today&apos;s Orders</CardDescription>
            <ShoppingBag className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{metrics.todays_orders}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Placed today (Dhaka time)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Today&apos;s Sales</CardDescription>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700">
              {formatBDT(metrics.todays_sales)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Excludes cancelled/returned
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Awaiting Confirmation</CardDescription>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">
              {metrics.pending_orders}
            </p>
            <Link
              href="/admin/orders?status=pending"
              className="mt-1 inline-flex items-center text-xs font-medium text-emerald-700 hover:underline"
            >
              Review pending orders
              <ArrowRight className="ml-1 h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Low-Stock Items</CardDescription>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-rose-700">
              {metrics.low_stock_items}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Stock at 5 units or fewer
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>New Customers (7d)</CardDescription>
            <UserPlus className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{metrics.new_customers_week}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Joined in the last 7 days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 30-Day Sales Line Chart & Orders by Status Bar Chart */}
      <DashboardCharts
        salesLast30Days={metrics.sales_last_30_days}
        ordersByStatus={metrics.orders_by_status}
      />

      {/* Recent Orders (Latest 10) & Low-Stock Items Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Orders (Latest 10)</CardTitle>
              <CardDescription>
                Click any order to view items or advance status.
              </CardDescription>
            </div>
            <Link
              href="/admin/orders"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders placed yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((ord) => (
                      <TableRow key={ord.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          <Link
                            href={`/admin/orders/${ord.id}`}
                            className="text-emerald-700 hover:underline"
                          >
                            {ord.order_number}
                          </Link>
                        </TableCell>
                        <TableCell className="text-xs">
                          <p className="font-medium">{ord.customer_name}</p>
                          <p className="text-muted-foreground">
                            {ord.customer_phone}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {formatBDT(ord.total_amount)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "capitalize text-[11px]",
                              ORDER_STATUS_STYLES[ord.status]
                            )}
                          >
                            {ord.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Low-Stock Items</CardTitle>
              <CardDescription>
                Active products or sizes with 5 or fewer units left.
              </CardDescription>
            </div>
            <Link
              href="/admin/inventory"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Inventory
            </Link>
          </CardHeader>
          <CardContent>
            {lowStockRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                All active products and sizes are well-stocked.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product / Size</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lowStockRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="text-xs">
                          <Link
                            href={`/admin/products/${row.productId}/edit`}
                            className="font-medium text-emerald-700 hover:underline"
                          >
                            {row.productName}
                          </Link>
                          {row.variantName && (
                            <span className="block text-muted-foreground">
                              Size: {row.variantName}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.sku}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={row.stock === 0 ? "destructive" : "outline"}
                            className={
                              row.stock > 0
                                ? "border-amber-300 bg-amber-50 text-amber-900"
                                : ""
                            }
                          >
                            {row.stock} left
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
