import "server-only";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { deals, insuranceCompanies } from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";
import { buildDealScopeWhere } from "./deals.queries";

/**
 * Aggregates authorized, non-deleted deal volume by insurer directly inside
 * PostgreSQL (SUM + COUNT + GROUP BY) instead of fetching raw deal rows to JS.
 */
export async function getInsurerVolumeAnalytics(scope: ServerVisibilityScope) {
  const scopeWhere = buildDealScopeWhere(scope);

  const rows = await db
    .select({
      id: insuranceCompanies.id,
      name: insuranceCompanies.name,
      dealCount: count(deals.id),
      grossSum: sql<string>`COALESCE(SUM(${deals.grossPremium}), 0)::text`,
    })
    .from(deals)
    .innerJoin(
      insuranceCompanies,
      eq(deals.insuranceCompanyId, insuranceCompanies.id),
    )
    .where(scopeWhere)
    .groupBy(insuranceCompanies.id, insuranceCompanies.name)
    .orderBy(desc(sql`COALESCE(SUM(${deals.grossPremium}), 0)`));

  const totalDeals = rows.reduce((sum, r) => sum + Number(r.dealCount), 0);

  return {
    totalDeals,
    byCompany: rows.map((r) => ({
      id: r.id,
      name: r.name,
      count: Number(r.dealCount),
      gross: r.grossSum,
    })),
  };
}
