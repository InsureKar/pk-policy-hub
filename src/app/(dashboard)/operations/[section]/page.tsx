import { redirect } from "next/navigation";
import { assertManagementOrAdmin, requireSession } from "@/lib/rbac";
import { Card, CardContent } from "@/components/ui/card";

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

  const title = SECTION_TITLES[section] ?? "Operations";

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
