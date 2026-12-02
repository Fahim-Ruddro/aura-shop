"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBDT } from "@/lib/format";
import type {
  DailySalesPoint,
  OrderStatusBreakdownPoint,
} from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DashboardChartsProps {
  salesLast30Days: DailySalesPoint[];
  ordersByStatus: OrderStatusBreakdownPoint[];
}

export function DashboardCharts({
  salesLast30Days,
  ordersByStatus,
}: DashboardChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Sales Last 30 Days Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sales — Last 30 Days (BDT)</CardTitle>
          <CardDescription>
            Daily completed &amp; active order revenue over the past 30 days.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={salesLast30Days}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(val) => `৳${val}`}
                  width={64}
                />
                <Tooltip
                  formatter={(value) => [
                    formatBDT(Number(value ?? 0)),
                    "Sales",
                  ]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: "#059669" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Orders by Status Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Orders by Status</CardTitle>
          <CardDescription>
            Distribution of all orders across workflow stages.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ordersByStatus}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                <Tooltip
                  formatter={(value) => [Number(value ?? 0), "Orders"]}
                />
                <Bar
                  dataKey="count"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
