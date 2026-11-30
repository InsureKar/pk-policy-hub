import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  appSettings,
  dealInstallments,
  dealStages,
  deals,
  profiles,
} from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import {
  DashboardClient,
  type DashboardDealRow,
} from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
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

  const [dealRows, stages, settingRow, staffRows] = await Promise.all([
    db
      .select({
        id: deals.id,
        dealNumber: deals.dealNumber,
        grossPremium: deals.grossPremium,
        netPremium: deals.netPremium,
        basePercentage: deals.basePercentage,
        taggedPremium: deals.taggedPremium,
        commissionPercentage: deals.commissionPercentage,
        stageId: deals.stageId,
        paymentSchedule: deals.paymentSchedule,
        assignedDoId: deals.assignedDoId,
        teamLeadId: deals.teamLeadId,
        teamId: deals.teamId,
        createdAt: deals.createdAt,
      })
      .from(deals)
      .where(whereClause)
      .orderBy(desc(deals.createdAt))
      .limit(1000),
    db.select().from(dealStages),
    db.query.appSettings.findFirst({
      where: eq(appSettings.key, "tagged_premium_base_percentage"),
    }),
    scope.all
      ? db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            email: profiles.email,
          })
          .from(profiles)
      : scope.role === "team_lead" && scope.ledTeamIds.length > 0
        ? db
            .select({
              id: profiles.id,
              fullName: profiles.fullName,
              email: profiles.email,
            })
            .from(profiles)
            .where(inArray(profiles.teamId, scope.ledTeamIds))
        : Promise.resolve([]),
  ]);

  const wonSet = new Set(stages.filter((s) => s.isWon).map((s) => s.id));
  const lostSet = new Set(stages.filter((s) => s.isLost).map((s) => s.id));

  const dealIds = dealRows.map((d) => d.id);
  const instRows =
    dealIds.length > 0
      ? await db
          .select({
            dealId: dealInstallments.dealId,
            grossPremium: dealInstallments.grossPremium,
            netPremium: dealInstallments.netPremium,
            paidAmount: dealInstallments.paidAmount,
            paymentStatus: dealInstallments.paymentStatus,
          })
          .from(dealInstallments)
          .where(inArray(dealInstallments.dealId, dealIds))
      : [];

  const serializedDeals: DashboardDealRow[] = dealRows.map((d) => ({
    id: d.id,
    dealNumber: d.dealNumber,
    grossPremium: d.grossPremium,
    netPremium: d.netPremium,
    basePercentage: d.basePercentage,
    taggedPremium: d.taggedPremium,
    commissionPercentage: d.commissionPercentage,
    isWon: !!d.stageId && wonSet.has(d.stageId),
    isLost: !!d.stageId && lostSet.has(d.stageId),
    paymentSchedule: d.paymentSchedule,
    assignedDoId: d.assignedDoId,
    teamLeadId: d.teamLeadId,
    teamId: d.teamId,
    createdAt: d.createdAt.toISOString(),
  }));

  const staffOptions = staffRows.map((p) => ({
    value: p.id,
    label: p.fullName || p.email,
    sublabel: p.email,
  }));

  return (
    <DashboardClient
      role={scope.role}
      currentUserId={scope.profileId}
      currentTeamId={scope.teamId}
      deals={serializedDeals}
      installments={instRows}
      staffOptions={staffOptions}
      defaultBasePercentage={settingRow?.value ?? "13"}
    />
  );
}
