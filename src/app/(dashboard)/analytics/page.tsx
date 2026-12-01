import { redirect } from "next/navigation";
import { getInsurerVolumeAnalytics } from "@/db/queries/analytics.queries";
import { assertTeamLeadOrAbove, getServerVisibilityScope } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  try {
    await assertTeamLeadOrAbove();
  } catch {
    redirect("/dashboard");
  }

  const scope = await getServerVisibilityScope();
  const { totalDeals, byCompany } = await getInsurerVolumeAnalytics(scope);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Production distribution across {totalDeals} authorized active deals.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Volume by Insurer</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Insurer</TableHead>
                <TableHead className="text-right">Deals</TableHead>
                <TableHead className="text-right">Gross Premium</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byCompany.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold text-foreground">
                    {row.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.count}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {fmtPKR(Number(row.gross))}
                  </TableCell>
                </TableRow>
              ))}
              {byCompany.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={3}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No authorized deal data available.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
