import { redirect } from "next/navigation";
import { eq, inArray, or } from "drizzle-orm";
import Decimal from "decimal.js";
import { db } from "@/db";
import { deals, insuranceCompanies } from "@/db/schema";
import { assertTeamLeadOrAbove, getServerVisibilityScope } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  try {
    await assertTeamLeadOrAbove();
  } catch {
    redirect("/dashboard");
  }

  const scope = await getServerVisibilityScope();
  const whereClause = scope.all
    ? undefined
    : scope.ledTeamIds.length > 0
      ? or(
          inArray(deals.teamId, scope.ledTeamIds),
          eq(deals.teamLeadId, scope.profileId),
          eq(deals.assignedDoId, scope.profileId),
        )
      : eq(deals.assignedDoId, scope.profileId);

  const [dealRows, companies] = await Promise.all([
    db.select().from(deals).where(whereClause),
    db.select().from(insuranceCompanies),
  ]);

  const byCompany = companies
    .map((c) => {
      const list = dealRows.filter((d) => d.insuranceCompanyId === c.id);
      const gross = list.reduce(
        (acc, d) => acc.plus(new Decimal(d.grossPremium || 0)),
        new Decimal(0),
      );
      return {
        id: c.id,
        name: c.name,
        count: list.length,
        gross: gross.toFixed(2),
      };
    })
    .filter((x) => x.count > 0);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Production distribution across {dealRows.length} authorized deals.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Volume by Insurer</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Insurer</th>
                <th className="text-right px-4 py-3">Deals</th>
                <th className="text-right px-4 py-3">Gross Premium</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {byCompany.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3 text-right">{row.count}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {fmtPKR(Number(row.gross))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
