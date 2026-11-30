import { desc } from "drizzle-orm";
import { db } from "@/db";
import { dealInstallments } from "@/db/schema";
import { requireSession } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";
import Decimal from "decimal.js";

export const dynamic = "force-dynamic";

export default async function AccountsDashboardPage() {
  await requireSession();
  const installments = await db
    .select()
    .from(dealInstallments)
    .orderBy(desc(dealInstallments.createdAt))
    .limit(500);

  let paidTotal = new Decimal(0);
  let pendingTotal = new Decimal(0);

  for (const inst of installments) {
    if (inst.paymentStatus === "paid") {
      paidTotal = paidTotal.plus(new Decimal(inst.paidAmount || inst.amount || 0));
    } else {
      pendingTotal = pendingTotal.plus(new Decimal(inst.amount || inst.grossPremium || 0));
    }
  }

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Accounts Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Receivables, installments, and collection overview.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Collected Installments
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(paidTotal.toFixed(2)))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Pending / Outstanding
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {fmtPKR(Number(pendingTotal.toFixed(2)))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Tracked Installment Rows
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {installments.length}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
