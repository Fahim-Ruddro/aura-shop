import Link from "next/link";
import { Activity, Filter } from "lucide-react";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { getAdminActivityLogs } from "@/lib/data/analytics";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import { Badge } from "@/components/ui/badge";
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

interface AdminActivityLogPageProps {
  searchParams: Promise<{
    user?: string;
    type?: string;
    from?: string;
    to?: string;
  }>;
}

const ACTION_CATEGORY_OPTIONS = [
  { value: "", label: "All Action Types" },
  { value: "product", label: "Products" },
  { value: "variant", label: "Product Sizes (Variants)" },
  { value: "category", label: "Categories" },
  { value: "stock", label: "Stock Movements" },
  { value: "order", label: "Orders" },
  { value: "coupon", label: "Coupons" },
  { value: "settings", label: "Delivery Settings" },
  { value: "role", label: "Staff Roles" },
  { value: "customer", label: "Customer Access" },
];

export default async function AdminActivityLogPage({
  searchParams,
}: AdminActivityLogPageProps) {
  await requireAdminPageAccess("activity-log");
  const params = await searchParams;

  const actorFilter = params.user?.trim() || "";
  const typeFilter = params.type?.trim() || "";
  const fromFilter = params.from?.trim() || "";
  const toFilter = params.to?.trim() || "";

  const supabase = await createClient();

  const [logs, { data: staffData }] = await Promise.all([
    getAdminActivityLogs({
      actorId: actorFilter || undefined,
      entityType: typeFilter || undefined,
      startDate: fromFilter || undefined,
      endDate: toFilter || undefined,
    }),
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .in("role", ["staff", "manager", "admin"])
      .order("full_name", { ascending: true }),
  ]);

  const staffList = (staffData ?? []) as Pick<
    Profile,
    "id" | "full_name" | "email" | "role"
  >[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Activity Log</h1>
        <p className="text-sm text-muted-foreground">
          Admin-only audit trail recording every change across products, stock, orders, coupons, settings, and roles.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="h-4 w-4 text-emerald-600" />
            Filter Audit Trail
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="log-user">Staff / Admin User</Label>
              <select
                id="log-user"
                name="user"
                defaultValue={actorFilter}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="">All Users</option>
                {staffList.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name || member.email} ({member.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-type">Action Type</Label>
              <select
                id="log-type"
                name="type"
                defaultValue={typeFilter}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                {ACTION_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-from">From Date</Label>
              <Input
                id="log-from"
                name="from"
                type="date"
                defaultValue={fromFilter}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-to">To Date</Label>
              <Input
                id="log-to"
                name="to"
                type="date"
                defaultValue={toFilter}
              />
            </div>

            <div className="flex items-end gap-2">
              <Button
                type="submit"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Apply Filters
              </Button>
              {(actorFilter || typeFilter || fromFilter || toFilter) && (
                <Link
                  href="/admin/activity-log"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Reset
                </Link>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Audit Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-600" />
            Recorded Actions ({logs.length})
          </CardTitle>
          <CardDescription>
            Showing up to 200 most recent audit events with before and after values.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No activity log entries match the current filters.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Item &amp; Summary</TableHead>
                    <TableHead>Old vs. New Values</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString("en-BD", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-medium">{entry.actor_name}</p>
                        <Badge
                          variant="outline"
                          className="mt-0.5 uppercase text-[10px]"
                        >
                          {entry.actor_role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="font-mono text-[11px]"
                        >
                          {entry.action_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs text-xs">
                        <p className="font-semibold text-foreground">
                          {entry.entity_label}
                        </p>
                        <p className="text-muted-foreground">{entry.summary}</p>
                      </TableCell>
                      <TableCell className="max-w-sm text-[11px]">
                        {entry.old_values || entry.new_values ? (
                          <div className="space-y-1 font-mono">
                            {entry.old_values && (
                              <div className="rounded bg-rose-50 px-2 py-1 text-rose-900">
                                <span className="font-semibold">Old:</span>{" "}
                                {JSON.stringify(entry.old_values)}
                              </div>
                            )}
                            {entry.new_values && (
                              <div className="rounded bg-emerald-50 px-2 py-1 text-emerald-900">
                                <span className="font-semibold">New:</span>{" "}
                                {JSON.stringify(entry.new_values)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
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
  );
}
