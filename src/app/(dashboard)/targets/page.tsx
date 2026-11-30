import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { profiles, userTargets } from "@/db/schema";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TargetsPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }

  const [targetRows, profileRows] = await Promise.all([
    db.select().from(userTargets).orderBy(desc(userTargets.periodMonth)),
    db.select().from(profiles),
  ]);

  const profileMap = new Map(
    profileRows.map((p) => [p.id, p.fullName || p.email]),
  );

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Monthly Targets
        </h1>
        <p className="text-sm text-muted-foreground">
          Assigned tagged-business targets across DOs and Team Leads.
        </p>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Staff Member</th>
                <th className="text-left px-4 py-3">Period Month</th>
                <th className="text-right px-4 py-3">Target Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {targetRows.map((t) => (
                <tr key={t.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">
                    {profileMap.get(t.userId) ?? "—"}
                  </td>
                  <td className="px-4 py-3">{t.periodMonth}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {fmtPKR(Number(t.targetAmount))}
                  </td>
                </tr>
              ))}
              {targetRows.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No monthly targets configured yet.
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
