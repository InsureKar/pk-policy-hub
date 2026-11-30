import { redirect } from "next/navigation";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { deals } from "@/db/schema";
import { assertAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDate, fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UnassignedLeadsPage() {
  try {
    await assertAdmin();
  } catch {
    redirect("/dashboard");
  }

  const rows = await db
    .select()
    .from(deals)
    .where(isNull(deals.assignedDoId))
    .orderBy(desc(deals.createdAt))
    .limit(200);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Unassigned Leads
        </h1>
        <p className="text-sm text-muted-foreground">
          Deals with no Development Officer assigned ({rows.length}).
        </p>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Deal #</th>
                <th className="text-left px-4 py-3">Type</th>
                <th className="text-right px-4 py-3">Gross Premium</th>
                <th className="text-left px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((d) => (
                <tr key={d.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{d.dealNumber}</td>
                  <td className="px-4 py-3 capitalize">{d.dealType}</td>
                  <td className="px-4 py-3 text-right">
                    {fmtPKR(Number(d.grossPremium))}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {fmtDate(d.createdAt)}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="text-center py-12 text-muted-foreground"
                  >
                    All deals have been assigned.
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
