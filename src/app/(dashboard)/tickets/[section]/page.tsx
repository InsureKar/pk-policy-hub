import { redirect } from "next/navigation";
import { assertTeamLeadOrAbove, requireSession } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const TITLES: Record<string, string> = {
  all: "All Tickets",
  mine: "My Tickets",
  team: "Team Tickets",
  sla: "SLA Compliance",
  reports: "Service Desk Reports",
};

export default async function TicketsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  try {
    if (section === "sla") {
      await assertTeamLeadOrAbove();
    } else {
      await requireSession();
    }
  } catch {
    redirect("/dashboard");
  }

  const title = TITLES[section] ?? "Service Desk";

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">
          Role-verified Service Desk view.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {title} queue is active.
        </CardContent>
      </Card>
    </div>
  );
}
