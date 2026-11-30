import { and, eq, ne, type SQL } from "drizzle-orm";
import { deals } from "@/db/schema";

export type ProductionFilterMode =
  | "all"
  | "do_personal"
  | "team_lead_personal"
  | "team_subordinate_rollup"
  | "team_aggregate_total";

export type ProductionScope =
  | { type: "all" }
  | { type: "do_personal"; doId: string }
  | { type: "team_lead_personal"; teamLeadId: string }
  | { type: "team_subordinate_rollup"; teamLeadId: string; teamId?: string }
  | { type: "team_aggregate_total"; teamId: string };

/**
 * Bug #1 Fix (SQL / Drizzle DAL):
 * Disentangles direct producer sales (`assigned_do_id`) from supervisory
 * hierarchy (`team_lead_id`) so a DO's business never leaks into a Team Lead's
 * personal production when filtered.
 */
export function buildProductionFilter(
  scope: ProductionScope,
): SQL | undefined {
  switch (scope.type) {
    case "all":
      return undefined;
    case "do_personal":
      return eq(deals.assignedDoId, scope.doId);
    case "team_lead_personal":
      return eq(deals.assignedDoId, scope.teamLeadId);
    case "team_subordinate_rollup":
      return scope.teamId
        ? and(
            eq(deals.teamId, scope.teamId),
            ne(deals.assignedDoId, scope.teamLeadId),
          )
        : and(
            eq(deals.teamLeadId, scope.teamLeadId),
            ne(deals.assignedDoId, scope.teamLeadId),
          );
    case "team_aggregate_total":
      return eq(deals.teamId, scope.teamId);
  }
}

export interface AttributableDeal {
  assignedDoId: string | null;
  teamLeadId: string | null;
  teamId: string | null;
}

/**
 * Pure in-memory counterpart to `buildProductionFilter` used by dashboard
 * selectors and parity tests.
 */
export function matchesProductionScope(
  deal: AttributableDeal,
  scope: ProductionScope,
): boolean {
  switch (scope.type) {
    case "all":
      return true;
    case "do_personal":
      return deal.assignedDoId === scope.doId;
    case "team_lead_personal":
      return deal.assignedDoId === scope.teamLeadId;
    case "team_subordinate_rollup":
      if (scope.teamId) {
        return (
          deal.teamId === scope.teamId &&
          deal.assignedDoId !== scope.teamLeadId
        );
      }
      return (
        deal.teamLeadId === scope.teamLeadId &&
        deal.assignedDoId !== scope.teamLeadId
      );
    case "team_aggregate_total":
      return deal.teamId === scope.teamId;
  }
}
