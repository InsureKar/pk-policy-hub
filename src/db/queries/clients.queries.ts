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
import { clients } from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";
import type { KeysetCursor } from "./deals.queries";

export function buildClientScopeWhere(scope: ServerVisibilityScope): SQL | undefined {
  const notDeleted = isNull(clients.deletedAt);
  if (scope.all) return notDeleted;

  const accessFilter =
    scope.role === "team_lead"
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

  return and(notDeleted, accessFilter);
}

/**
 * Fetches paginated active clients with explicit column projections,
 * keyset cursor pagination, and server-side COUNT(*).
 */
export async function getPaginatedClients(
  scope: ServerVisibilityScope,
  options: { limit?: number; cursor?: KeysetCursor } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 250);
  const baseWhere = buildClientScopeWhere(scope);

  const cursorWhere = options.cursor
    ? or(
        lt(clients.createdAt, options.cursor.createdAt),
        and(
          eq(clients.createdAt, options.cursor.createdAt),
          lt(clients.id, options.cursor.id),
        ),
      )
    : undefined;

  const combinedWhere =
    baseWhere && cursorWhere ? and(baseWhere, cursorWhere) : (baseWhere ?? cursorWhere);

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: clients.id,
        clientType: clients.clientType,
        companyName: clients.companyName,
        fullName: clients.fullName,
        phone: clients.phone,
        email: clients.email,
        cnic: clients.cnic,
        city: clients.city,
        createdAt: clients.createdAt,
      })
      .from(clients)
      .where(combinedWhere)
      .orderBy(desc(clients.createdAt), desc(clients.id))
      .limit(limit + 1),
    db.select({ total: count() }).from(clients).where(baseWhere),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);

  return {
    items: pageRows.map((c) => ({
      id: c.id,
      clientType: c.clientType,
      companyName: c.companyName,
      fullName: c.fullName,
      phone: c.phone,
      email: c.email,
      cnic: c.cnic,
      city: c.city,
      createdAt: c.createdAt.toISOString(),
    })),
    totalCount: Number(totalResult[0]?.total ?? 0),
    nextCursor:
      hasMore && lastRow
        ? { createdAt: lastRow.createdAt.toISOString(), id: lastRow.id }
        : null,
  };
}
