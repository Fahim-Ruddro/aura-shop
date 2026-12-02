import { requireAdminPageAccess } from "@/lib/auth/guards";
import { canWriteSection } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { Coupon } from "@/types/database";
import { CouponsManager } from "@/components/admin/coupons/coupons-manager";

export default async function AdminCouponsPage() {
  const actor = await requireAdminPageAccess("coupons");
  const canWrite = canWriteSection(actor.role, "coupons");

  const supabase = await createClient();
  const { data } = await supabase
    .from("coupons")
    .select("*")
    .order("created_at", { ascending: false });

  const coupons = (data ?? []) as Coupon[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Coupons</h1>
        <p className="text-sm text-muted-foreground">
          Create and manage percentage or fixed BDT discount codes and customer usage limits.
        </p>
      </div>

      <CouponsManager coupons={coupons} canWrite={canWrite} />
    </div>
  );
}
