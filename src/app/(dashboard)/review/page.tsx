import { redirect } from "next/navigation";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ReviewUserPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Review User</h1>
        <p className="text-sm text-muted-foreground">
          Inspect user-level deals, targets, and activity.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          User review module active.
        </CardContent>
      </Card>
    </div>
  );
}
