import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { profiles, teams } from "@/db/schema";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }

  const [teamRows, profileRows] = await Promise.all([
    db.select().from(teams).orderBy(asc(teams.name)),
    db.select().from(profiles),
  ]);

  const profileMap = new Map(
    profileRows.map((p) => [p.id, p.fullName || p.email]),
  );

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Teams</h1>
        <p className="text-sm text-muted-foreground">
          Sales branches, assigned Team Leads, and member counts.
        </p>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Team Name</th>
                <th className="text-left px-4 py-3">Location</th>
                <th className="text-left px-4 py-3">Team Lead</th>
                <th className="text-right px-4 py-3">Members</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {teamRows.map((t) => {
                const count = profileRows.filter((p) => p.teamId === t.id).length;
                return (
                  <tr key={t.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{t.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {t.location || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {t.leadId ? (profileMap.get(t.leadId) ?? "—") : "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge variant="secondary">{count}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
