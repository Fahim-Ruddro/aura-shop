import { requireAdminPageAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import { StaffRolesManager } from "@/components/admin/settings/staff-roles-manager";

export default async function AdminStaffPage() {
  const actor = await requireAdminPageAccess("staff");
  const supabase = await createClient();

  const { data: staffData } = await supabase
    .from("profiles")
    .select("*")
    .in("role", ["staff", "manager", "admin"])
    .order("created_at", { ascending: true });

  const staffAccounts = (staffData ?? []) as Profile[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Staff Management</h1>
        <p className="text-sm text-muted-foreground">
          Admin-only directory to view staff accounts and assign roles.
        </p>
      </div>

      <StaffRolesManager
        staffAccounts={staffAccounts}
        currentAdminId={actor.id}
      />
    </div>
  );
}
