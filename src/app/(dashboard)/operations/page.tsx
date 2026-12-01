import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperationsOverviewCounts } from "@/db/queries/operations.queries";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OperationsDashboardPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/dashboard");
  }

  const metrics = await getOperationsOverviewCounts();

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Operations Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Underwriting, commissions, travel postings, payroll, dispatch, and refunds.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link href="/operations/underwriting">
          <Card className="hover:border-primary/50 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Underwriting</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">
              {metrics.underwritingCount}
            </CardContent>
          </Card>
        </Link>
        <Link href="/operations/refunds">
          <Card className="hover:border-primary/50 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Refunds</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">
              {metrics.refundCount}
            </CardContent>
          </Card>
        </Link>
        <Link href="/operations/dispatch">
          <Card className="hover:border-primary/50 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Dispatch</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">
              {metrics.dispatchCount}
            </CardContent>
          </Card>
        </Link>
        <Link href="/operations/expenses">
          <Card className="hover:border-primary/50 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Expenses ({metrics.expenseCount})</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">
              {fmtPKR(Number(metrics.expenseTotal))}
            </CardContent>
          </Card>
        </Link>
        <Link href="/operations/payroll">
          <Card className="hover:border-primary/50 transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Payroll ({metrics.payrollCount})</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">
              {fmtPKR(Number(metrics.payrollTotal))}
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
