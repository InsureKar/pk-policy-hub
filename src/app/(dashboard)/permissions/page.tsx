import { redirect } from "next/navigation";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PermissionsPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Access &amp; Permissions
        </h1>
        <p className="text-sm text-muted-foreground">
          4-Tier RBAC matrix: Admin, Management, Team Lead, and DO.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Permissions matrix active.
        </CardContent>
      </Card>
    </div>
  );
}
