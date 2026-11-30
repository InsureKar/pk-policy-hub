import { requireSession } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function TicketsDashboardPage() {
  await requireSession();
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Service Desk</h1>
        <p className="text-sm text-muted-foreground">
          Support tickets, SLA tracking, and resolution metrics.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Service Desk dashboard active.
        </CardContent>
      </Card>
    </div>
  );
}
