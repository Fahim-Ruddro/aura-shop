import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdminPageAccess } from "@/lib/auth/guards";
import { canWriteSection } from "@/lib/auth/permissions";
import type { Category, ProductWithCategory } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import {
  ProductsTable,
  type ProductSortField,
  type SortDirection,
} from "@/components/admin/products/products-table";

const PAGE_SIZE = 12;
const VALID_STATUSES = ["active", "draft", "archived"];
const VALID_SORT_FIELDS: ProductSortField[] = [
  "name",
  "price",
  "stock",
  "created_at",
];

interface AdminProductsPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    status?: string;
    sort?: string;
    dir?: string;
    page?: string;
    error?: string;
  }>;
}

export default async function AdminProductsPage({
  searchParams,
}: AdminProductsPageProps) {
  const params = await searchParams;
  const profile = await requireAdminPageAccess("products");
  const canEdit = canWriteSection(profile.role, "products");

  const searchQuery = (params.q ?? "").trim();
  const categoryFilter = (params.category ?? "").trim();
  const statusFilter = VALID_STATUSES.includes(params.status ?? "")
    ? (params.status as string)
    : "";
  const sortField: ProductSortField = VALID_SORT_FIELDS.includes(
    params.sort as ProductSortField
  )
    ? (params.sort as ProductSortField)
    : "created_at";
  const sortDir: SortDirection = params.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();

  let productsQuery = supabase
    .from("products")
    .select(
      "*, categories(id, name, slug, is_active)",
      { count: "exact" }
    );

  if (searchQuery) {
    const safeSearch = searchQuery.replace(/[,%()]/g, " ").trim();
    if (safeSearch) {
      productsQuery = productsQuery.or(
        `name.ilike.%${safeSearch}%,brand.ilike.%${safeSearch}%,slug.ilike.%${safeSearch}%`
      );
    }
  }

  if (categoryFilter) {
    productsQuery = productsQuery.eq("category_id", categoryFilter);
  }

  if (statusFilter) {
    productsQuery = productsQuery.eq("status", statusFilter);
  }

  productsQuery = productsQuery
    .order(sortField, { ascending: sortDir === "asc" })
    .range(from, to);

  const [{ data: productsData, count }, { data: categoriesData }] =
    await Promise.all([
      productsQuery,
      supabase
        .from("categories")
        .select("id, name")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

  return (
    <div className="space-y-6">
      {params.error === "forbidden" && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" />
          <p>
            Your role (<strong>{profile.role}</strong>) has view-only access to
            products.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground">
            Manage Aura Shop catalog items, variants, pricing in BDT (৳), and
            status.
          </p>
        </div>
        <Badge variant={canEdit ? "default" : "secondary"}>
          {canEdit ? "Full Edit Access" : "View Only (Staff)"}
        </Badge>
      </div>

      <ProductsTable
        products={(productsData ?? []) as unknown as ProductWithCategory[]}
        categories={(categoriesData ?? []) as Pick<Category, "id" | "name">[]}
        totalCount={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        searchQuery={searchQuery}
        categoryFilter={categoryFilter}
        statusFilter={statusFilter}
        sortField={sortField}
        sortDir={sortDir}
        canEdit={canEdit}
      />
    </div>
  );
}
