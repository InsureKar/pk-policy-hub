import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  dealInstallments,
  dealStages,
  deals,
  insuranceCompanies,
  insuranceTypes,
  profiles,
} from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import { DealDetailClient } from "@/components/deals/DealDetailClient";

export const dynamic = "force-dynamic";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scope = await getServerVisibilityScope();

  const scopeWhere = scope.all
    ? eq(deals.id, id)
    : scope.role === "team_lead"
      ? scope.ledTeamIds.length > 0
        ? and(
            eq(deals.id, id),
            or(
              inArray(deals.teamId, scope.ledTeamIds),
              eq(deals.teamLeadId, scope.profileId),
              eq(deals.assignedDoId, scope.profileId),
            ),
          )
        : and(eq(deals.id, id), eq(deals.assignedDoId, scope.profileId))
      : and(eq(deals.id, id), eq(deals.assignedDoId, scope.profileId));

  const deal = await db.query.deals.findFirst({ where: scopeWhere });
  if (!deal) {
    notFound();
  }

  const [stages, instRows, clientRow, companyRow, typeRow, doRow, tlRow] =
    await Promise.all([
      db.select().from(dealStages).orderBy(asc(dealStages.sortOrder)),
      db
        .select()
        .from(dealInstallments)
        .where(eq(dealInstallments.dealId, deal.id))
        .orderBy(asc(dealInstallments.installmentNumber)),
      deal.clientId
        ? db.query.clients.findFirst({ where: eq(clients.id, deal.clientId) })
        : Promise.resolve(null),
      deal.insuranceCompanyId
        ? db.query.insuranceCompanies.findFirst({
            where: eq(insuranceCompanies.id, deal.insuranceCompanyId),
          })
        : Promise.resolve(null),
      deal.insuranceTypeId
        ? db.query.insuranceTypes.findFirst({
            where: eq(insuranceTypes.id, deal.insuranceTypeId),
          })
        : Promise.resolve(null),
      deal.assignedDoId
        ? db.query.profiles.findFirst({
            where: eq(profiles.id, deal.assignedDoId),
          })
        : Promise.resolve(null),
      deal.teamLeadId
        ? db.query.profiles.findFirst({
            where: eq(profiles.id, deal.teamLeadId),
          })
        : Promise.resolve(null),
    ]);

  return (
    <DealDetailClient
      deal={{
        id: deal.id,
        dealNumber: deal.dealNumber,
        dealType: deal.dealType,
        policyNumber: deal.policyNumber,
        clientName: clientRow?.companyName || clientRow?.fullName || "—",
        companyName: companyRow?.name ?? "—",
        typeName: typeRow?.name ?? "—",
        stageId: deal.stageId,
        doName: doRow?.fullName || doRow?.email || "—",
        teamLeadName: tlRow?.fullName || tlRow?.email || "—",
        grossPremium: deal.grossPremium,
        netPremium: deal.netPremium,
        basePercentage: deal.basePercentage,
        taggedPremium: deal.taggedPremium,
        commissionPercentage: deal.commissionPercentage,
        notes: deal.notes,
        createdAt: deal.createdAt.toISOString(),
      }}
      stageOptions={stages.map((s) => ({ value: s.id, label: s.name }))}
      installments={instRows.map((i) => ({
        id: i.id,
        installmentNumber: i.installmentNumber,
        label: i.label,
        dueDate: i.dueDate,
        grossPremium: i.grossPremium,
        paidAmount: i.paidAmount,
        paymentStatus: i.paymentStatus,
      }))}
    />
  );
}
