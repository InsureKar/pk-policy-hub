import { redirect } from "next/navigation";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ActivityLogPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Activity Log</h1>
        <p className="text-sm text-muted-foreground">
          System-wide audit events and security logs.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Activity log active.
        </CardContent>
      </Card>
    </div>
  );
}
