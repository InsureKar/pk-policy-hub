import { redirect } from "next/navigation";
import { getTicketsList } from "@/db/queries/support.queries";
import {
  assertTeamLeadOrAbove,
  getServerVisibilityScope,
  requireSession,
} from "@/lib/rbac";
import { TicketsClient } from "@/components/support/TicketsClient";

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

  const scope = await getServerVisibilityScope();
  const rows = await getTicketsList(scope, section);
  const title = TITLES[section] ?? "Service Desk";

  return (
    <TicketsClient
      title={title}
      tickets={rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
