import Link from "next/link";
import {
  BarChart3,
  Download,
  FolderTree,
  Package,
  TrendingUp,
} from "lucide-react";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { getAdminSalesReport } from "@/lib/data/analytics";
import { formatBDT } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AdminReportsPageProps {
  searchParams: Promise<{ from?: string; to?: string }>;
}

function getDefaultDhakaDateRange(): { from: string; to: string } {
  const now = new Date();
  const to = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
  }).format(now);
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  const from = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
  }).format(thirtyDaysAgo);
  return { from, to };
}

export default async function AdminReportsPage({
  searchParams,
}: AdminReportsPageProps) {
  await requireAdminPageAccess("reports");
  const params = await searchParams;
  const defaults = getDefaultDhakaDateRange();
  const fromDate = params.from?.trim() || defaults.from;
  const toDate = params.to?.trim() || defaults.to;

  const report = await getAdminSalesReport(fromDate, toDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Sales Reports &amp; Exports
          </h1>
          <p className="text-sm text-muted-foreground">
            Database-aggregated sales analytics, top-performing items, category breakdown, and CSV exports.
          </p>
        </div>

        {/* CSV Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            download
            href={`/api/admin/export/orders?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="mr-1.5 h-4 w-4 text-emerald-700" />
            Export Orders CSV
          </a>
          <a
            download
            href="/api/admin/export/products"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="mr-1.5 h-4 w-4 text-emerald-700" />
            Export Products CSV
          </a>
          <a
            download
            href="/api/admin/export/customers"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="mr-1.5 h-4 w-4 text-emerald-700" />
            Export Customers CSV
          </a>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardContent className="pt-6">
          <form method="GET" className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-from">From Date</Label>
              <Input
                id="report-from"
                name="from"
                type="date"
                defaultValue={fromDate}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="report-to">To Date</Label>
              <Input
                id="report-to"
                name="to"
                type="date"
                defaultValue={toDate}
              />
            </div>

            <Button
              type="submit"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Generate Report
            </Button>

            <Link
              href="/admin/reports"
              className={buttonVariants({ variant: "outline" })}
            >
              Last 30 Days
            </Link>
          </form>
        </CardContent>
      </Card>

      {/* Summary KPIs for Selected Range */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Net Sales Revenue</CardDescription>
            <CardTitle className="text-2xl text-emerald-700">
              {formatBDT(report.gross_sales)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            From {report.valid_orders} active/completed orders
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Orders Placed</CardDescription>
            <CardTitle className="text-2xl">{report.total_orders}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Includes all order statuses
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Order Value</CardDescription>
            <CardTitle className="text-2xl">
              {formatBDT(report.average_order_value)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Per non-cancelled order
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Coupon Discounts Given</CardDescription>
            <CardTitle className="text-2xl">
              {formatBDT(report.total_discounts)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Delivery collected: {formatBDT(report.delivery_collected)}
          </CardContent>
        </Card>
      </div>

      {/* Top 10 Products by Quantity & by Revenue */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-emerald-600" />
              Top 10 Products by Quantity Sold
            </CardTitle>
            <CardDescription>
              Ranked by total units ordered ({fromDate} to {toDate}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.top_by_quantity.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No product sales recorded in this date range.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Units</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.top_by_quantity.map((item, idx) => (
                      <TableRow key={item.product_key}>
                        <TableCell className="text-xs font-semibold text-muted-foreground">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {item.product_name}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold">
                          {item.total_quantity}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatBDT(item.total_revenue)}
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Top 10 Products by Revenue
            </CardTitle>
            <CardDescription>
              Ranked by gross BDT generated ({fromDate} to {toDate}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.top_by_revenue.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No product sales recorded in this date range.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Units</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.top_by_revenue.map((item, idx) => (
                      <TableRow key={item.product_key}>
                        <TableCell className="text-xs font-semibold text-muted-foreground">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {item.product_name}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold text-emerald-700">
                          {formatBDT(item.total_revenue)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {item.total_quantity}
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

      {/* Sales by Category & Daily Sales Table */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderTree className="h-4 w-4 text-emerald-600" />
              Sales by Category
            </CardTitle>
            <CardDescription>
              Category revenue share across the selected period.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.sales_by_category.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No category sales data in this date range.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Units Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.sales_by_category.map((cat) => (
                      <TableRow key={cat.category_name}>
                        <TableCell className="text-xs font-medium">
                          {cat.category_name}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {cat.units_sold}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold text-emerald-700">
                          {formatBDT(cat.revenue)}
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              Daily Sales Breakdown
            </CardTitle>
            <CardDescription>
              Day-by-day order volume and net revenue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.daily_sales.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders recorded between {fromDate} and {toDate}.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Orders</TableHead>
                      <TableHead className="text-right">Discounts</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.daily_sales.map((day) => (
                      <TableRow key={day.date}>
                        <TableCell className="text-xs font-medium">
                          {day.date}
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {day.valid_orders} / {day.orders}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatBDT(day.discounts)}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold text-emerald-700">
                          {formatBDT(day.revenue)}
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
