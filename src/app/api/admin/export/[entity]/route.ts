import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/guards";
import { canAccessSection } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  // Include UTF-8 BOM so Excel and Google Sheets open BDT (৳) and Bengali characters cleanly
  return `\uFEFF${lines.join("\r\n")}`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ entity: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile || profile.is_blocked || !canAccessSection(profile.role, "reports")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { entity } = await context.params;
  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("from")?.trim() || "";
  const endDate = searchParams.get("to")?.trim() || "";

  const supabase = await createClient();
  const todayStamp = new Date().toISOString().slice(0, 10);

  if (entity === "orders") {
    let query = supabase
      .from("orders")
      .select(
        "order_number, created_at, customer_name, customer_email, customer_phone, delivery_zone, payment_method, payment_status, status, subtotal, discount_amount, coupon_code, delivery_charge, total_amount"
      )
      .order("created_at", { ascending: false });

    if (startDate) {
      query = query.gte("created_at", `${startDate}T00:00:00+06:00`);
    }
    if (endDate) {
      query = query.lte("created_at", `${endDate}T23:59:59+06:00`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const csv = buildCsv(
      [
        "Order Number",
        "Date (ISO)",
        "Customer Name",
        "Customer Email",
        "Customer Phone",
        "Delivery Zone",
        "Payment Method",
        "Payment Status",
        "Order Status",
        "Subtotal (BDT)",
        "Discount (BDT)",
        "Coupon Code",
        "Delivery Charge (BDT)",
        "Total Amount (BDT)",
      ],
      (data ?? []).map((o) => [
        o.order_number,
        o.created_at,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.delivery_zone,
        o.payment_method,
        o.payment_status,
        o.status,
        o.subtotal,
        o.discount_amount,
        o.coupon_code ?? "",
        o.delivery_charge,
        o.total_amount,
      ])
    );

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aura-shop-orders-${todayStamp}.csv"`,
      },
    });
  }

  if (entity === "products") {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, slug, brand, country_of_origin, price, sale_price, stock, status, created_at, categories(name)"
      )
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const csv = buildCsv(
      [
        "Product ID",
        "Name",
        "Slug",
        "Category",
        "Brand",
        "Country of Origin",
        "Price (BDT)",
        "Sale Price (BDT)",
        "Base Stock",
        "Status",
        "Created At",
      ],
      (data ?? []).map((p) => {
        const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
        return [
          p.id,
          p.name,
          p.slug,
          cat?.name ?? "",
          p.brand,
          p.country_of_origin,
          p.price,
          p.sale_price ?? "",
          p.stock,
          p.status,
          p.created_at,
        ];
      })
    );

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aura-shop-products-${todayStamp}.csv"`,
      },
    });
  }

  if (entity === "customers") {
    const [{ data: profiles, error }, { data: orders }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, is_blocked, created_at")
        .eq("role", "customer")
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("customer_id, total_amount, status")
        .not("customer_id", "is", null),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const totals = new Map<string, { orders: number; spent: number }>();
    for (const ord of orders ?? []) {
      if (!ord.customer_id) continue;
      const cur = totals.get(ord.customer_id) ?? { orders: 0, spent: 0 };
      const valid = ord.status !== "cancelled" && ord.status !== "returned";
      totals.set(ord.customer_id, {
        orders: cur.orders + 1,
        spent: cur.spent + (valid ? Number(ord.total_amount ?? 0) : 0),
      });
    }

    const csv = buildCsv(
      [
        "Customer ID",
        "Full Name",
        "Email",
        "Phone",
        "Total Orders",
        "Total Spent (BDT)",
        "Account Status",
        "Joined Date",
      ],
      (profiles ?? []).map((c) => {
        const stat = totals.get(c.id) ?? { orders: 0, spent: 0 };
        return [
          c.id,
          c.full_name,
          c.email,
          c.phone ?? "",
          stat.orders,
          stat.spent.toFixed(2),
          c.is_blocked ? "Blocked" : "Active",
          c.created_at,
        ];
      })
    );

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aura-shop-customers-${todayStamp}.csv"`,
      },
    });
  }

  return NextResponse.json({ error: "Unknown export entity" }, { status: 400 });
}
