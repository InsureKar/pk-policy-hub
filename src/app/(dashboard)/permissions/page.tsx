import { redirect } from "next/navigation";
import { getPermissionsOverview } from "@/db/queries/support.queries";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { PermissionsClient } from "@/components/admin/PermissionsClient";

export const dynamic = "force-dynamic";

export default async function PermissionsPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }

  const { users, perms, auditRows } = await getPermissionsOverview();

  return (
    <PermissionsClient
      users={users}
      perms={perms}
      auditRows={auditRows.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
