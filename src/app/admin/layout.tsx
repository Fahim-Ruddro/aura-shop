import { requireAdminPageAccess } from "@/lib/auth/guards";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminThemeProvider } from "@/components/admin/admin-theme-provider";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAdminPageAccess();

  return (
    <AdminThemeProvider>
      <AdminShell profile={profile}>{children}</AdminShell>
    </AdminThemeProvider>
  );
}