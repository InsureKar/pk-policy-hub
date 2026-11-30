import { redirect } from "next/navigation";
import Decimal from "decimal.js";
import { db } from "@/db";
import { dealStages, deals, insuranceCompanies } from "@/db/schema";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function IncomePage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }

  const [dealRows, stages, companies] = await Promise.all([
    db.select().from(deals),
    db.select().from(dealStages),
    db.select().from(insuranceCompanies),
  ]);

  const wonSet = new Set(stages.filter((s) => s.isWon).map((s) => s.id));
  const wonDeals = dealRows.filter((d) => d.stageId && wonSet.has(d.stageId));

  let totalGross = new Decimal(0);
  let totalNet = new Decimal(0);
  let totalTagged = new Decimal(0);
  let totalIncome = new Decimal(0);

  for (const d of wonDeals) {
    totalGross = totalGross.plus(new Decimal(d.grossPremium || 0));
    totalNet = totalNet.plus(new Decimal(d.netPremium || 0));
    totalTagged = totalTagged.plus(new Decimal(d.taggedPremium || 0));
    totalIncome = totalIncome.plus(new Decimal(d.totalIncome || 0));
  }

  const byCompany = companies
    .map((c) => {
      const cDeals = wonDeals.filter((d) => d.insuranceCompanyId === c.id);
      const gross = cDeals.reduce(
        (acc, d) => acc.plus(new Decimal(d.grossPremium || 0)),
        new Decimal(0),
      );
      const tagged = cDeals.reduce(
        (acc, d) => acc.plus(new Decimal(d.taggedPremium || 0)),
        new Decimal(0),
      );
      return {
        id: c.id,
        name: c.name,
        count: cDeals.length,
        gross: gross.toFixed(2),
        tagged: tagged.toFixed(2),
      };
    })
    .filter((x) => x.count > 0);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Income Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Management &amp; Admin executive revenue summary across{" "}
          {wonDeals.length} won deals.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Won Gross Premium
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(totalGross.toFixed(2)))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Won Net Premium
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(totalNet.toFixed(2)))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Won Tagged Business
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(totalTagged.toFixed(2)))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Brokerage Income
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(totalIncome.toFixed(2)))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Won Business by Insurer</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Insurance Company</th>
                <th className="text-right px-4 py-3">Won Deals</th>
                <th className="text-right px-4 py-3">Gross Premium</th>
                <th className="text-right px-4 py-3">Tagged Business</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {byCompany.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3 text-right">{row.count}</td>
                  <td className="px-4 py-3 text-right">
                    {fmtPKR(Number(row.gross))}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {fmtPKR(Number(row.tagged))}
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
