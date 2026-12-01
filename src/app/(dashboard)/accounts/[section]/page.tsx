import { redirect } from "next/navigation";
import {
  getAccountsSummaryReport,
  getInstallmentsList,
  getInvoicesList,
  getPayablesList,
  getPaymentsList,
  getReceivablesList,
  getSalesLedgerList,
  getTaxRecordsList,
} from "@/db/queries/accounts.queries";
import {
  assertManagementOrAdmin,
  assertTeamLeadOrAbove,
  getServerVisibilityScope,
  requireSession,
} from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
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

  const scope = await getServerVisibilityScope();
  const title = SECTION_TITLES[section] ?? "Accounts";

  if (section === "receivables") {
    const rows = await getReceivablesList(scope);
    return (
      <AccountsShell title={title} subtitle={`${rows.length} receivables tracked.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Receivable #</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.receivableNumber}</TableCell>
                <TableCell>{r.clientName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.firstDueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.totalAmount))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.paidAmount))}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.outstandingAmount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={7} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "invoices") {
    const rows = await getInvoicesList(scope);
    return (
      <AccountsShell title={title} subtitle={`${rows.length} invoices issued.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Invoice #</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Issue Date</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.invoiceNumber}</TableCell>
                <TableCell>{r.clientName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.issueDate)}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.dueDate)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.totalAmount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "payments") {
    const rows = await getPaymentsList(scope);
    return (
      <AccountsShell title={title} subtitle={`${rows.length} payment receipts recorded.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Receivable #</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Bank</TableHead>
              <TableHead>Payment Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.receivableNumber}</TableCell>
                <TableCell className="capitalize">{r.paymentMethod.replace(/_/g, " ")}</TableCell>
                <TableCell className="text-muted-foreground">{r.transactionReference ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.receivingBank ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.paymentDate)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.amount))}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "payables" || section === "b2b") {
    const rows = await getPayablesList(section === "b2b" ? "b2b_commission" : undefined);
    return (
      <AccountsShell title={title} subtitle={`${rows.length} ledger entries.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Payee</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Original</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.payeeName ?? r.description ?? "—"}</TableCell>
                <TableCell className="capitalize text-muted-foreground">{r.category.replace(/_/g, " ")}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.dueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.originalAmount))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.paidAmount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "tax") {
    const rows = await getTaxRecordsList();
    return (
      <AccountsShell title={title} subtitle={`${rows.length} tax records.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Tax Type</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Base</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="text-right">Tax Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold uppercase">{r.taxType}</TableCell>
                <TableCell className="capitalize text-muted-foreground">{r.sourceType}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.periodDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.baseAmount))}</TableCell>
                <TableCell className="text-right tabular-nums">{r.rate}%</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.amount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={7} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "sales") {
    const rows = await getSalesLedgerList(scope);
    return (
      <AccountsShell title={title} subtitle={`${rows.length} deals in sales ledger.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Deal #</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Gross Premium</TableHead>
              <TableHead className="text-right">Net Premium</TableHead>
              <TableHead className="text-right">Commission (After Tax)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.dealNumber}</TableCell>
                <TableCell>{r.clientName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.createdAt)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.grossPremium))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.netPremium))}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.commissionAfterTax ?? 0))}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </AccountsShell>
    );
  }

  if (section === "reports") {
    const summary = await getAccountsSummaryReport();
    return (
      <div className="p-6 max-w-[1440px] mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">Live PostgreSQL financial ledger summary.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Receivables ({summary.receivables?.count ?? 0})</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-semibold tabular-nums">{fmtPKR(Number(summary.receivables?.total ?? 0))}</div>
              <p className="text-xs text-muted-foreground">Outstanding: {fmtPKR(Number(summary.receivables?.outstanding ?? 0))}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Payables ({summary.payables?.count ?? 0})</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-semibold tabular-nums">{fmtPKR(Number(summary.payables?.total ?? 0))}</div>
              <p className="text-xs text-muted-foreground">Paid: {fmtPKR(Number(summary.payables?.paid ?? 0))}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Tax / WHT ({summary.taxes?.count ?? 0})</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-semibold tabular-nums">{fmtPKR(Number(summary.taxes?.total ?? 0))}</div>
              <p className="text-xs text-muted-foreground">Paid: {fmtPKR(Number(summary.taxes?.paid ?? 0))}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const rows = await getInstallmentsList();
  return (
    <AccountsShell title={title} subtitle={`${rows.length} installment schedules tracked.`}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>#</TableHead>
            <TableHead>Label</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="text-right">Paid</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-semibold">{r.installmentNumber}</TableCell>
              <TableCell>{r.label ?? "Installment"}</TableCell>
              <TableCell className="text-muted-foreground">{fmtDate(r.dueDate)}</TableCell>
              <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.grossPremium || r.amount))}</TableCell>
              <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.paidAmount))}</TableCell>
              <TableCell><StatusBadge status={r.paymentStatus} /></TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={6} />}
        </TableBody>
      </Table>
    </AccountsShell>
  );
}

function AccountsShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <Card>
        <CardContent className="p-0">{children}</CardContent>
      </Card>
    </div>
  );
}

function EmptyRow({ colSpan }: { colSpan: number }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="text-center py-10 text-muted-foreground">
        No records found.
      </TableCell>
    </TableRow>
  );
}
