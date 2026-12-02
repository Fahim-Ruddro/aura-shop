import { requireAdminPageAccess } from "@/lib/auth/guards";
import { getDeliveryFeeConfig } from "@/lib/data/settings";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import { DeliverySettingsForm } from "@/components/admin/settings/delivery-settings-form";
import { StaffRolesManager } from "@/components/admin/settings/staff-roles-manager";

export default async function AdminSettingsPage() {
  const actor = await requireAdminPageAccess("settings");
  const supabase = await createClient();

  const [deliveryConfig, { data: staffData }] = await Promise.all([
    getDeliveryFeeConfig(),
    supabase
      .from("profiles")
      .select("*")
      .in("role", ["staff", "manager", "admin"])
      .order("created_at", { ascending: true }),
  ]);

  const staffAccounts = (staffData ?? []) as Profile[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings &amp; Staff</h1>
        <p className="text-sm text-muted-foreground">
          Configure Dhaka/Outside Dhaka delivery fees and manage staff role permissions.
        </p>
      </div>

      <DeliverySettingsForm initialSettings={deliveryConfig} />

      <StaffRolesManager
        staffAccounts={staffAccounts}
        currentAdminId={actor.id}
      />
    </div>
  );
}
