import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import {
  ClientsClient,
  type ClientListItem,
} from "@/components/clients/ClientsClient";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const scope = await getServerVisibilityScope();

  const whereClause = scope.all
    ? undefined
    : scope.role === "team_lead"
      ? scope.ledTeamIds.length > 0
        ? or(
            inArray(clients.teamId, scope.ledTeamIds),
            eq(clients.teamLeadId, scope.profileId),
            eq(clients.doId, scope.profileId),
          )
        : or(
            eq(clients.teamLeadId, scope.profileId),
            eq(clients.doId, scope.profileId),
          )
      : or(
          eq(clients.doId, scope.profileId),
          eq(clients.createdBy, scope.profileId),
        );

  const rows = await db
    .select()
    .from(clients)
    .where(whereClause)
    .orderBy(desc(clients.createdAt))
    .limit(250);

  const serialized: ClientListItem[] = rows.map((c) => ({
    id: c.id,
    clientType: c.clientType,
    companyName: c.companyName,
    fullName: c.fullName,
    phone: c.phone,
    email: c.email,
    cnic: c.cnic,
    city: c.city,
    createdAt: c.createdAt.toISOString(),
  }));

  return <ClientsClient clients={serialized} />;
}
