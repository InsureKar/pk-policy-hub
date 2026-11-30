import { asc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  appSettings,
  clients,
  dealStages,
  insuranceCompanies,
  insuranceTypes,
  leadSources,
  profiles,
} from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import { NewDealClient } from "@/components/deals/NewDealClient";

export const dynamic = "force-dynamic";

export default async function NewDealPage() {
  const scope = await getServerVisibilityScope();

  const clientWhere = scope.all
    ? undefined
    : scope.role === "team_lead"
      ? scope.ledTeamIds.length > 0
        ? or(
            inArray(clients.teamId, scope.ledTeamIds),
            eq(clients.teamLeadId, scope.profileId),
            eq(clients.doId, scope.profileId),
          )
        : eq(clients.doId, scope.profileId)
      : or(eq(clients.doId, scope.profileId), eq(clients.createdBy, scope.profileId));

  const [
    clientRows,
    companyRows,
    typeRows,
    stageRows,
    sourceRows,
    staffRows,
    baseSetting,
  ] = await Promise.all([
    db.select().from(clients).where(clientWhere).orderBy(asc(clients.companyName)),
    db
      .select()
      .from(insuranceCompanies)
      .where(eq(insuranceCompanies.active, true))
      .orderBy(asc(insuranceCompanies.name)),
    db
      .select()
      .from(insuranceTypes)
      .where(eq(insuranceTypes.active, true))
      .orderBy(asc(insuranceTypes.name)),
    db.select().from(dealStages).orderBy(asc(dealStages.sortOrder)),
    db
      .select()
      .from(leadSources)
      .where(eq(leadSources.active, true))
      .orderBy(asc(leadSources.name)),
    scope.all
      ? db.select().from(profiles).orderBy(asc(profiles.fullName))
      : scope.role === "team_lead" && scope.ledTeamIds.length > 0
        ? db
            .select()
            .from(profiles)
            .where(inArray(profiles.teamId, scope.ledTeamIds))
            .orderBy(asc(profiles.fullName))
        : Promise.resolve([]),
    db.query.appSettings.findFirst({
      where: eq(appSettings.key, "tagged_premium_base_percentage"),
    }),
  ]);

  return (
    <NewDealClient
      role={scope.role}
      currentUserId={scope.profileId}
      defaultBasePercentage={baseSetting?.value ?? "13"}
      clientOptions={clientRows.map((c) => ({
        value: c.id,
        label: c.companyName || c.fullName || "Unnamed Client",
        sublabel: c.phone ?? undefined,
      }))}
      companyOptions={companyRows.map((c) => ({ value: c.id, label: c.name }))}
      typeOptions={typeRows.map((t) => ({ value: t.id, label: t.name }))}
      stageOptions={stageRows.map((s) => ({ value: s.id, label: s.name }))}
      sourceOptions={sourceRows.map((s) => ({ value: s.id, label: s.name }))}
      doOptions={staffRows.map((p) => ({
        value: p.id,
        label: p.fullName || p.email,
        sublabel: p.email,
      }))}
    />
  );
}
