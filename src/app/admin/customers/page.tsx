import Link from "next/link";
import { Eye, Search, Users } from "lucide-react";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { formatBDT } from "@/lib/format";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AdminCustomersPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function AdminCustomersPage({
  searchParams,
}: AdminCustomersPageProps) {
  await requireAdminPageAccess("customers");
  const { q } = await searchParams;
  const searchQuery = (q ?? "").trim();

  const supabase = await createClient();

  let profilesQuery = supabase
    .from("profiles")
    .select("*")
    .eq("role", "customer")
    .order("created_at", { ascending: false });

  if (searchQuery) {
    profilesQuery = profilesQuery.or(
      `full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`
    );
  }

  const [{ data: customerProfiles }, { data: ordersData }] = await Promise.all([
    profilesQuery,
    supabase
      .from("orders")
      .select("customer_id, total_amount, status")
      .not("customer_id", "is", null),
  ]);

  const customers = (customerProfiles ?? []) as Profile[];

  const statsByCustomer = new Map<
    string,
    { orderCount: number; totalSpent: number }
  >();

  for (const ord of ordersData ?? []) {
    if (!ord.customer_id) continue;
    const prev = statsByCustomer.get(ord.customer_id) ?? {
      orderCount: 0,
      totalSpent: 0,
    };
    const isCountedSpend =
      ord.status !== "cancelled" && ord.status !== "returned";
    statsByCustomer.set(ord.customer_id, {
      orderCount: prev.orderCount + 1,
      totalSpent:
        prev.totalSpent + (isCountedSpend ? Number(ord.total_amount ?? 0) : 0),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Search customers, review lifetime spend, inspect saved addresses, or manage account access.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-600" />
                Customer Directory ({customers.length})
              </CardTitle>
              <CardDescription>
                Showing registered customer accounts and order metrics.
              </CardDescription>
            </div>

            <form method="GET" className="flex w-full max-w-sm gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  name="q"
                  defaultValue={searchQuery}
                  placeholder="Search name, phone, or email..."
                  className="pl-9"
                  aria-label="Search customers by name, phone, or email"
                />
              </div>
              <Button type="submit" variant="secondary">
                Search
              </Button>
              {searchQuery && (
                <Link
                  href="/admin/customers"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Clear
                </Link>
              )}
            </form>
          </div>
        </CardHeader>

        <CardContent>
          {customers.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {searchQuery
                ? `No customers matched "${searchQuery}".`
                : "No customer accounts registered yet."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((customer) => {
                    const stats = statsByCustomer.get(customer.id) ?? {
                      orderCount: 0,
                      totalSpent: 0,
                    };
                    return (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium">
                          {customer.full_name || "Unnamed Customer"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {customer.phone || "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {customer.email}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {stats.orderCount}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700">
                          {formatBDT(stats.totalSpent)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(customer.created_at).toLocaleDateString(
                            "en-BD",
                            { dateStyle: "medium" }
                          )}
                        </TableCell>
                        <TableCell>
                          {customer.is_blocked ? (
                            <Badge variant="destructive">Blocked</Badge>
                          ) : (
                            <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                              Active
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/admin/customers/${customer.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            Details
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
