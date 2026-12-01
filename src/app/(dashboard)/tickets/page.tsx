import { getTicketsList } from "@/db/queries/support.queries";
import { getServerVisibilityScope } from "@/lib/rbac";
import { TicketsClient } from "@/components/support/TicketsClient";

export const dynamic = "force-dynamic";

export default async function TicketsDashboardPage() {
  const scope = await getServerVisibilityScope();
  const rows = await getTicketsList(scope);

  return (
    <TicketsClient
      title="Service Desk"
      tickets={rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
