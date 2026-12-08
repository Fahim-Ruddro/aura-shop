# Aura Shop — Organic E-Commerce Storefront & Admin Operations Platform

Aura Shop is a full-stack e-commerce storefront and role-based admin operations console built for organic pantry staples in Bangladesh (priced in BDT `৳`). It pairs a customer-facing storefront with a four-tier RBAC admin panel enforced at both the Next.js application layer and the Supabase PostgreSQL (RLS + RPC) layer.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Server Actions, `src/proxy.ts` middleware)
- **Language & Styling:** TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, `next-themes`
- **Database & Auth:** Supabase (PostgreSQL, Auth SSR, Row-Level Security, `SECURITY DEFINER` RPCs)
- **Data & Validation:** TanStack Table, Zod, Sonner
- **Payments & Email:** Cash on Delivery (COD) out of the box, optional Stripe Checkout + Webhook (`/api/webhooks/stripe`), optional Resend order confirmation emails
- **Testing:** Vitest (unit & UI integration) + Playwright (end-to-end production suite)

---

## Key Features

### Customer Storefront
- **Dynamic Home Page:** Database-driven hero and promotional banners, curated categories, featured harvests, and new arrivals (`/`).
- **Catalog Search & Filtering:** Full-text search, category pages (`/categories/[slug]`), sorting, and stock filters synced to URL query parameters (`/search`).
- **Cart & Checkout:** Guest cart persisted in `localStorage` with automatic merge upon sign-in, Inside Dhaka vs. Outside Dhaka delivery fee calculation, configurable free-delivery threshold, promo coupon validation, Cash on Delivery (COD), and optional Stripe card checkout (`/cart`, `/checkout`).
- **Customer Account Portal:** Order history and live status timelines, saved shipping addresses, and wishlist management (`/account/*`).

### Admin Operations Console (`/admin`)
- **Dashboard & Reports:** Sales KPIs, 30-day revenue trends, order status breakdowns, date-range sales reports, and CSV exports (`/admin`, `/admin/reports`, `/api/admin/export/[entity]`).
- **Order Fulfillment Workflow:** Strict state-machine transitions (`pending` → `confirmed` → `packed` → `shipped` → `delivered`, plus `cancelled` / `returned` with automatic inventory restock and `return` stock movement logging), automatic COD `paid` marking on delivery, internal staff notes, and printable invoices (`/admin/orders`, `/admin/orders/[id]/invoice`).
- **Catalog & Inventory Management:** Products, variants, categories, stock adjustments, low-stock tracking, customer profiles, coupons, staff role management, delivery settings, and immutable audit logs (`/admin/activity-log`).
- **Resilience & Accessibility:** Route-level `loading.tsx` skeletons, `error.tsx` boundaries across admin routes, skip-to-content links, and semantic landmarks.

### Stretch Features
1. **Bulk Actions:** Multi-select bulk order status transitions with workflow validation and optional timeline notes (`/admin/orders`), plus bulk product archiving (`/admin/products`).
2. **CSV Product Import:** RFC-4180 CSV uploader and editable preview dialog on `/admin/products` with a downloadable sample template, upsert-by-slug support, row-level validation reporting, and audit logging.
3. **Home Page Banner Management:** Full CRUD, display ordering, and active/hidden toggles at `/admin/banners` backed by `public.home_banners` with RLS—live on `/` immediately.
4. **Admin-Scoped Dark Mode:** Light/dark theme toggle in the admin top bar (`next-themes` scoped to `/admin`, automatically reverting `.dark` when navigating back to the storefront).

---

## Role-Based Access Control (RBAC)

Permissions are enforced in `src/proxy.ts`, Server Action guards (`requireAdminPageAccess` / `requireSectionWriteAccess`), and Supabase RLS/RPC policies.

| Admin Section | Route | Customer | Staff | Manager | Admin |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Dashboard | `/admin` | Blocked | Read | Read | Read |
| Orders & Fulfillment | `/admin/orders` | Blocked | Read / Write | Read / Write | Read / Write |
| Products (Bulk & CSV) | `/admin/products` | Blocked | View Only | Read / Write | Read / Write |
| Categories | `/admin/categories` | Blocked | View Only | Read / Write | Read / Write |
| Inventory | `/admin/inventory` | Blocked | Blocked | Read / Write | Read / Write |
| Customers | `/admin/customers` | Blocked | Blocked | Read / Write | Read / Write |
| Coupons | `/admin/coupons` | Blocked | Blocked | Read / Write | Read / Write |
| Home Page Banners | `/admin/banners` | Blocked | Blocked | Read / Write | Read / Write |
| Sales Reports & Exports | `/admin/reports` | Blocked | Blocked | Read / Export | Read / Export |
| Staff Management | `/admin/staff` | Blocked | Blocked | Blocked | Read / Write |
| Store & Delivery Settings | `/admin/settings` | Blocked | Blocked | Blocked | Read / Write |
| Activity Log | `/admin/activity-log` | Blocked | Blocked | Blocked | Read |

- Unauthenticated requests to `/admin/*` redirect to `/login?next=...`.
- Authenticated `customer` accounts visiting `/admin/*` redirect to `/?error=unauthorized`.
- `staff` or `manager` accounts visiting restricted sections redirect to `/admin?error=forbidden`.

---

## Seeded Demo & Test Accounts

Run `node scripts/seed-test-users.mjs` to create or reset all four role accounts:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `customer@aurashop.com` | `Password123!` |
| **Staff** | `staff@aurashop.com` | `Password123!` |
| **Manager** | `manager@aurashop.com` | `Password123!` |
| **Admin** | `admin@aurashop.com` | `Password123!` |

---

### Test Coverage Summary
- **Vitest (`npm test`):** 16 tests across 4 files covering BDT formatting, Zod order/checkout validation, cart reducer logic, and `CartProvider` + `CartPageClient` integration.
- **Playwright (`npm run test:e2e`):** 7 end-to-end tests against the production build covering:
  1. Unauthenticated access blocked across all 12 `/admin` routes.
  2. Logged-in `customer` blocked across all 12 `/admin` routes.
  3. Full Cash on Delivery order lifecycle: customer checkout → staff RBAC check on `/admin/settings` → order transitions (`confirmed` → `packed` → `shipped` → `delivered`) → automatic COD `paid` payment update.
  4. Storefront home render and empty cart state.
  5. Storefront search submission and URL-synced sorting/stock filters.
  6. Guest cart persistence, quantity steppers, and `/checkout` authentication guard.
  7. Guest cart merge on sign-in and Inside Dhaka vs. Outside Dhaka delivery fee recalculation.

---