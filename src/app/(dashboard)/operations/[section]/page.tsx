import { redirect } from "next/navigation";
import {
  getCommissionPayablesList,
  getDispatchList,
  getEmployeePerformanceList,
  getExpensesList,
  getOperationsOverviewCounts,
  getPayrollList,
  getRefundsList,
  getReimbursementsList,
  getUnderwritingList,
} from "@/db/queries/operations.queries";
import {
  assertManagementOrAdmin,
  getServerVisibilityScope,
  requireSession,
} from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";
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
  underwriting: "Underwriting Requests",
  payroll: "Payroll Runs",
  commissions: "Commission Disbursements",
  performance: "Employee Performance",
  expenses: "Operating Expenses",
  reimbursements: "Staff Reimbursements",
  dispatch: "Policy Dispatch Records",
  refunds: "Refunds & Cancellations",
  reports: "Operations Reports",
};

const MGMT_ONLY = new Set([
  "payroll",
  "commissions",
  "performance",
  "expenses",
  "reports",
]);

export default async function OperationsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  try {
    if (MGMT_ONLY.has(section)) {
      await assertManagementOrAdmin();
    } else {
      await requireSession();
    }
  } catch {
    redirect("/dashboard");
  }

  const scope = await getServerVisibilityScope();
  const title = SECTION_TITLES[section] ?? "Operations";

  if (section === "underwriting") {
    const rows = await getUnderwritingList(scope);
    return (
      <OpsShell title={title} subtitle={`${rows.length} underwriting requests.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Request #</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Class / Product</TableHead>
              <TableHead>Request Date</TableHead>
              <TableHead className="text-right">Est. Premium</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.requestNo ?? r.id.slice(0, 8)}</TableCell>
                <TableCell>{r.clientName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.product ?? r.insuranceClass}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.requestDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.estimatedPremium ?? 0))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "payroll") {
    const rows = await getPayrollList();
    return (
      <OpsShell title={title} subtitle={`${rows.length} payroll runs.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Employee</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Gross</TableHead>
              <TableHead className="text-right">Deductions</TableHead>
              <TableHead className="text-right">Net Salary</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.employeeName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.periodYear}-{String(r.periodMonth).padStart(2, "0")}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.grossSalary))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.deductions))}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.netSalary))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "expenses") {
    const rows = await getExpensesList();
    return (
      <OpsShell title={title} subtitle={`${rows.length} operating expenses.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Code</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Tax</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.expenseCode}</TableCell>
                <TableCell>{r.vendor ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.expenseDate)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.amount))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.taxAmount))}</TableCell>
                <TableCell><StatusBadge status={r.approvalStatus} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "reimbursements") {
    const rows = await getReimbursementsList(scope);
    return (
      <OpsShell title={title} subtitle={`${rows.length} reimbursement claims.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Code</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.requestCode}</TableCell>
                <TableCell>{r.employeeName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.description}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.expenseDate)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.amount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "dispatch") {
    const rows = await getDispatchList();
    return (
      <OpsShell title={title} subtitle={`${rows.length} dispatch records.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Client</TableHead>
              <TableHead>Document Type</TableHead>
              <TableHead>Tracking #</TableHead>
              <TableHead>Dispatch Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.clientName ?? "—"}</TableCell>
                <TableCell>{r.documentType}</TableCell>
                <TableCell className="text-muted-foreground">{r.trackingNumber ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.dispatchDate)}</TableCell>
                <TableCell><StatusBadge status={r.documentStatus} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={5} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "refunds") {
    const rows = await getRefundsList(scope);
    return (
      <OpsShell title={title} subtitle={`${rows.length} refund records.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Policy #</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>DO</TableHead>
              <TableHead>Process Date</TableHead>
              <TableHead className="text-right">Premium</TableHead>
              <TableHead className="text-right">Refunded</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.policyNo}</TableCell>
                <TableCell>{r.name}</TableCell>
                <TableCell className="text-muted-foreground">{r.doName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.refundProcessDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.premium))}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.refunded))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={7} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "commissions") {
    const rows = await getCommissionPayablesList();
    return (
      <OpsShell title={title} subtitle={`${rows.length} commission payables.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Payee</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.payeeName ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{r.description ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{fmtDate(r.dueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.originalAmount))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.paidAmount))}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={6} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  if (section === "performance") {
    const rows = await getEmployeePerformanceList();
    return (
      <OpsShell title={title} subtitle={`${rows.length} staff members.`}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Employee</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="text-right">Deals</TableHead>
              <TableHead className="text-right">Gross Premium</TableHead>
              <TableHead className="text-right">Tagged Premium</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-semibold">{r.fullName}</TableCell>
                <TableCell className="text-muted-foreground">{r.email}</TableCell>
                <TableCell className="text-right tabular-nums">{r.dealCount}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtPKR(Number(r.grossSum))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtPKR(Number(r.taggedSum))}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={5} />}
          </TableBody>
        </Table>
      </OpsShell>
    );
  }

  const summary = await getOperationsOverviewCounts();
  return (
    <OpsShell title={title} subtitle="Consolidated operations metrics from PostgreSQL.">
      <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
        <div>Underwriting Requests: <span className="font-semibold">{summary.underwritingCount}</span></div>
        <div>Refunds: <span className="font-semibold">{summary.refundCount}</span></div>
        <div>Dispatch Records: <span className="font-semibold">{summary.dispatchCount}</span></div>
      </div>
    </OpsShell>
  );
}

function OpsShell({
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
