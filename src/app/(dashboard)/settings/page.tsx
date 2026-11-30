import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  try {
    await assertAdmin();
  } catch {
    redirect("/dashboard");
  }
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Super Admin system settings and default base percentage.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Admin settings active.
        </CardContent>
      </Card>
    </div>
  );
}
