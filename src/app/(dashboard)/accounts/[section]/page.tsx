import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { dealInstallments } from "@/db/schema";
import {
  assertManagementOrAdmin,
  assertTeamLeadOrAbove,
  requireSession,
} from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDate, fmtPKR } from "@/lib/format";

export const dynamic = "force-dynamic";

const SECTION_TITLES: Record<string, string> = {
  receivables: "Accounts Receivable",
  payables: "Accounts Payable",
  sales: "Sales Ledger",
  tax: "Tax & WHT Records",
  b2b: "B2B Commission Ledger",
  installments: "Deal Installments",
  invoices: "Invoices & Debit Notes",
  payments: "Payment Receipts",
  reports: "Finance Reports",
};

const MGMT_ONLY = new Set(["payables", "sales", "tax", "b2b"]);

export default async function AccountsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  try {
    if (MGMT_ONLY.has(section)) {
      await assertManagementOrAdmin();
    } else if (section === "reports") {
      await assertTeamLeadOrAbove();
    } else {
      await requireSession();
    }
  } catch {
    redirect("/dashboard");
  }

  const title = SECTION_TITLES[section] ?? "Accounts";

  if (section === "installments") {
    const rows = await db
      .select()
      .from(dealInstallments)
      .orderBy(desc(dealInstallments.createdAt))
      .limit(200);

    return (
      <div className="p-6 max-w-[1440px] mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length} installment schedules tracked.
          </p>
        </div>
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">#</th>
                  <th className="text-left px-4 py-3">Label</th>
                  <th className="text-left px-4 py-3">Due Date</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-right px-4 py-3">Paid</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">{r.installmentNumber}</td>
                    <td className="px-4 py-3">{r.label ?? "Installment"}</td>
                    <td className="px-4 py-3">{fmtDate(r.dueDate)}</td>
                    <td className="px-4 py-3 text-right">
                      {fmtPKR(Number(r.grossPremium || r.amount))}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {fmtPKR(Number(r.paidAmount))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize">
                        {r.paymentStatus}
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

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">
          Role-verified Next.js 15 App Router view for {title}.
        </p>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {title} module is active and protected by server-side RBAC.
        </CardContent>
      </Card>
    </div>
  );
}
