import { and, asc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { clients, deals, insuranceCompanies } from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDate, fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RenewalsPage() {
  const scope = await getServerVisibilityScope();
  const today = new Date().toISOString().slice(0, 10);
  const in60Days = new Date(Date.now() + 60 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const scopeWhere = scope.all
    ? undefined
    : scope.role === "team_lead"
      ? scope.ledTeamIds.length > 0
        ? or(
            inArray(deals.teamId, scope.ledTeamIds),
            eq(deals.teamLeadId, scope.profileId),
            eq(deals.assignedDoId, scope.profileId),
          )
        : eq(deals.assignedDoId, scope.profileId)
      : eq(deals.assignedDoId, scope.profileId);

  const [renewalDeals, clientRows, companyRows] = await Promise.all([
    db
      .select()
      .from(deals)
      .where(
        and(
          scopeWhere,
          gte(deals.policyEndDate, today),
          lte(deals.policyEndDate, in60Days),
        ),
      )
      .orderBy(asc(deals.policyEndDate)),
    db.select({ id: clients.id, companyName: clients.companyName }).from(clients),
    db
      .select({ id: insuranceCompanies.id, name: insuranceCompanies.name })
      .from(insuranceCompanies),
  ]);

  const clientMap = new Map(clientRows.map((c) => [c.id, c.companyName]));
  const companyMap = new Map(companyRows.map((c) => [c.id, c.name]));

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Upcoming Renewals (60 Days)
        </h1>
        <p className="text-sm text-muted-foreground">
          {renewalDeals.length} policies expiring between {today} and{" "}
          {in60Days}.
        </p>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Deal #</th>
                <th className="text-left px-4 py-3">Client</th>
                <th className="text-left px-4 py-3">Insurer</th>
                <th className="text-left px-4 py-3">Policy #</th>
                <th className="text-left px-4 py-3">Expiry Date</th>
                <th className="text-right px-4 py-3">Gross Premium</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {renewalDeals.map((d) => (
                <tr key={d.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{d.dealNumber}</td>
                  <td className="px-4 py-3">
                    {d.clientId ? (clientMap.get(d.clientId) ?? "—") : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {d.insuranceCompanyId
                      ? (companyMap.get(d.insuranceCompanyId) ?? "—")
                      : "—"}
                  </td>
                  <td className="px-4 py-3">{d.policyNumber ?? "—"}</td>
                  <td className="px-4 py-3">{fmtDate(d.policyEndDate)}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {fmtPKR(Number(d.grossPremium))}
                  </td>
                </tr>
              ))}
              {renewalDeals.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No policies expiring in the next 60 days.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
