import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  dealStages,
  deals,
  insuranceCompanies,
  profiles,
} from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import { DealsClient, type DealListItem } from "@/components/deals/DealsClient";

export const dynamic = "force-dynamic";

export default async function DealsPage() {
  const scope = await getServerVisibilityScope();

  const whereClause = scope.all
    ? undefined
    : scope.role === "team_lead"
      ? scope.ledTeamIds.length > 0
        ? or(
            inArray(deals.teamId, scope.ledTeamIds),
            eq(deals.teamLeadId, scope.profileId),
            eq(deals.assignedDoId, scope.profileId),
          )
        : or(
            eq(deals.teamLeadId, scope.profileId),
            eq(deals.assignedDoId, scope.profileId),
          )
      : eq(deals.assignedDoId, scope.profileId);

  const [dealRows, clientRows, companyRows, stageRows, profileRows] =
    await Promise.all([
      db
        .select()
        .from(deals)
        .where(whereClause)
        .orderBy(desc(deals.createdAt))
        .limit(250),
      db
        .select({
          id: clients.id,
          companyName: clients.companyName,
          fullName: clients.fullName,
          phone: clients.phone,
        })
        .from(clients),
      db
        .select({ id: insuranceCompanies.id, name: insuranceCompanies.name })
        .from(insuranceCompanies),
      db
        .select({ id: dealStages.id, name: dealStages.name })
        .from(dealStages),
      db
        .select({
          id: profiles.id,
          fullName: profiles.fullName,
          email: profiles.email,
        })
        .from(profiles),
    ]);

  const clientMap = new Map(
    clientRows.map((c) => [c.id, c.companyName || c.fullName || "—"]),
  );
  const companyMap = new Map(companyRows.map((c) => [c.id, c.name]));
  const stageMap = new Map(stageRows.map((s) => [s.id, s.name]));
  const profileMap = new Map(
    profileRows.map((p) => [p.id, p.fullName || p.email]),
  );

  const serialized: DealListItem[] = dealRows.map((d) => ({
    id: d.id,
    dealNumber: d.dealNumber,
    dealType: d.dealType,
    clientId: d.clientId,
    clientName: d.clientId ? (clientMap.get(d.clientId) ?? "—") : "—",
    stageId: d.stageId,
    stageName: d.stageId ? (stageMap.get(d.stageId) ?? "—") : "—",
    companyId: d.insuranceCompanyId,
    companyName: d.insuranceCompanyId
      ? (companyMap.get(d.insuranceCompanyId) ?? "—")
      : "—",
    assignedDoId: d.assignedDoId,
    doName: d.assignedDoId ? (profileMap.get(d.assignedDoId) ?? "—") : "—",
    grossPremium: d.grossPremium,
    taggedPremium: d.taggedPremium,
    createdAt: d.createdAt.toISOString(),
  }));

  return (
    <DealsClient
      deals={serialized}
      clientOptions={clientRows.map((c) => ({
        value: c.id,
        label: c.companyName || c.fullName || "Unnamed",
        sublabel: c.phone ?? undefined,
      }))}
      companyOptions={companyRows.map((c) => ({ value: c.id, label: c.name }))}
      stageOptions={stageRows.map((s) => ({ value: s.id, label: s.name }))}
      doOptions={profileRows.map((p) => ({
        value: p.id,
        label: p.fullName || p.email,
        sublabel: p.email,
      }))}
    />
  );
}
