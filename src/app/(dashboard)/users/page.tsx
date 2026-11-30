import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { profiles, teams, userRoles } from "@/db/schema";
import { assertAdmin } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  try {
    await assertAdmin();
  } catch {
    redirect("/dashboard");
  }

  const [profileRows, roleRows, teamRows] = await Promise.all([
    db.select().from(profiles).orderBy(asc(profiles.fullName)),
    db.select().from(userRoles),
    db.select().from(teams),
  ]);

  const roleMap = new Map(roleRows.map((r) => [r.userId, r.role]));
  const teamMap = new Map(teamRows.map((t) => [t.id, t.name]));

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          User Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Super Admin only: {profileRows.length} staff accounts synced with Clerk.
        </p>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Full Name</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-left px-4 py-3">Team</th>
                <th className="text-left px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {profileRows.map((p) => (
                <tr key={p.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">
                    {p.fullName || "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.email}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="uppercase text-xs">
                      {roleMap.get(p.id) ?? "do"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {p.teamId ? (teamMap.get(p.teamId) ?? "—") : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.isLocked ? "destructive" : "secondary"}>
                      {p.isLocked ? "Locked" : "Active"}
                    </Badge>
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
