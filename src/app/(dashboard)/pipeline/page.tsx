import { asc, desc, eq, inArray, or } from "drizzle-orm";
import Decimal from "decimal.js";
import Link from "next/link";
import { db } from "@/db";
import { clients, dealStages, deals } from "@/db/schema";
import { getServerVisibilityScope } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const scope = await getServerVisibilityScope();

  const whereClause = scope.all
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

  const [stages, dealRows, clientRows] = await Promise.all([
    db.select().from(dealStages).orderBy(asc(dealStages.sortOrder)),
    db
      .select()
      .from(deals)
      .where(whereClause)
      .orderBy(desc(deals.createdAt))
      .limit(400),
    db
      .select({
        id: clients.id,
        companyName: clients.companyName,
        fullName: clients.fullName,
      })
      .from(clients),
  ]);

  const clientMap = new Map(
    clientRows.map((c) => [c.id, c.companyName || c.fullName || "—"]),
  );

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
        <p className="text-sm text-muted-foreground">
          Stage-by-stage breakdown across {dealRows.length} visible deals.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stages.map((stage) => {
          const stageDeals = dealRows.filter((d) => d.stageId === stage.id);
          const totalGross = stageDeals.reduce(
            (acc, d) => acc.plus(new Decimal(d.grossPremium || 0)),
            new Decimal(0),
          );
          return (
            <Card key={stage.id} className="flex flex-col">
              <CardHeader className="pb-3 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">
                    {stage.name}
                  </CardTitle>
                  <Badge variant="secondary">{stageDeals.length}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {fmtPKR(Number(totalGross.toFixed(2)))}
                </div>
              </CardHeader>
              <CardContent className="p-3 space-y-2 max-h-[420px] overflow-y-auto">
                {stageDeals.slice(0, 20).map((d) => (
                  <Link
                    key={d.id}
                    href={`/deals/${d.id}`}
                    className="block rounded-md border p-2.5 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>{d.dealNumber}</span>
                      <span>{fmtPKR(Number(d.grossPremium))}</span>
                    </div>
                    <div className="text-xs text-muted-foreground truncate mt-1">
                      {d.clientId ? (clientMap.get(d.clientId) ?? "—") : "—"}
                    </div>
                  </Link>
                ))}
                {stageDeals.length === 0 && (
                  <div className="text-xs text-muted-foreground text-center py-6">
                    No deals in this stage
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
