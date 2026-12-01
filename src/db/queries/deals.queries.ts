import "server-only";
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  dealStages,
  deals,
  insuranceCompanies,
  profiles,
} from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";

export interface KeysetCursor {
  createdAt: Date;
  id: string;
}

export function buildDealScopeWhere(scope: ServerVisibilityScope): SQL | undefined {
  const notDeleted = isNull(deals.deletedAt);
  if (scope.all) return notDeleted;

  const accessFilter =
    scope.role === "team_lead"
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

  return and(notDeleted, accessFilter);
}

/**
 * Fetches paginated active deals using explicit column projections, SQL JOINs,
 * keyset cursor pagination, and a server-side COUNT(*).
 */
export async function getPaginatedDeals(
  scope: ServerVisibilityScope,
  options: { limit?: number; cursor?: KeysetCursor } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 250);
  const baseWhere = buildDealScopeWhere(scope);

  const cursorWhere = options.cursor
    ? or(
        lt(deals.createdAt, options.cursor.createdAt),
        and(
          eq(deals.createdAt, options.cursor.createdAt),
          lt(deals.id, options.cursor.id),
        ),
      )
    : undefined;

  const combinedWhere =
    baseWhere && cursorWhere ? and(baseWhere, cursorWhere) : (baseWhere ?? cursorWhere);

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: deals.id,
        dealNumber: deals.dealNumber,
        dealType: deals.dealType,
        clientId: deals.clientId,
        clientCompanyName: clients.companyName,
        clientFullName: clients.fullName,
        stageId: deals.stageId,
        stageName: dealStages.name,
        companyId: deals.insuranceCompanyId,
        companyName: insuranceCompanies.name,
        assignedDoId: deals.assignedDoId,
        doFullName: profiles.fullName,
        doEmail: profiles.email,
        grossPremium: deals.grossPremium,
        taggedPremium: deals.taggedPremium,
        createdAt: deals.createdAt,
      })
      .from(deals)
      .leftJoin(clients, eq(deals.clientId, clients.id))
      .leftJoin(dealStages, eq(deals.stageId, dealStages.id))
      .leftJoin(
        insuranceCompanies,
        eq(deals.insuranceCompanyId, insuranceCompanies.id),
      )
      .leftJoin(profiles, eq(deals.assignedDoId, profiles.id))
      .where(combinedWhere)
      .orderBy(desc(deals.createdAt), desc(deals.id))
      .limit(limit + 1),
    db.select({ total: count() }).from(deals).where(baseWhere),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);

  return {
    items: pageRows.map((d) => ({
      id: d.id,
      dealNumber: d.dealNumber,
      dealType: d.dealType,
      clientId: d.clientId,
      clientName: d.clientCompanyName || d.clientFullName || "—",
      stageId: d.stageId,
      stageName: d.stageName ?? "—",
      companyId: d.companyId,
      companyName: d.companyName ?? "—",
      assignedDoId: d.assignedDoId,
      doName: d.doFullName || d.doEmail || "—",
      grossPremium: d.grossPremium,
      taggedPremium: d.taggedPremium,
      createdAt: d.createdAt.toISOString(),
    })),
    totalCount: Number(totalResult[0]?.total ?? 0),
    nextCursor:
      hasMore && lastRow
        ? { createdAt: lastRow.createdAt.toISOString(), id: lastRow.id }
        : null,
  };
}
