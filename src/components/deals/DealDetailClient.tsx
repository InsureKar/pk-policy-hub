"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import { updateDealStageAction } from "@/actions/deals.actions";
import { fmtDate, fmtPKR } from "@/lib/format";
import { toast } from "sonner";
import { ArrowLeft, Save } from "lucide-react";

interface DealDetailProps {
  deal: {
    id: string;
    dealNumber: string;
    dealType: string;
    policyNumber: string | null;
    clientName: string;
    companyName: string;
    typeName: string;
    stageId: string | null;
    doName: string;
    teamLeadName: string;
    grossPremium: string;
    netPremium: string;
    basePercentage: string | null;
    taggedPremium: string | null;
    commissionPercentage: string;
    notes: string | null;
    createdAt: string;
  };
  stageOptions: SearchableOption[];
  installments: Array<{
    id: string;
    installmentNumber: number;
    label: string | null;
    dueDate: string | null;
    grossPremium: string;
    paidAmount: string;
    paymentStatus: string;
  }>;
}

export function DealDetailClient({
  deal,
  stageOptions,
  installments,
}: DealDetailProps) {
  const router = useRouter();
  const [stageId, setStageId] = useState(deal.stageId ?? "");
  const [busy, setBusy] = useState(false);

  const handleStageSave = async () => {
    if (!stageId || stageId === deal.stageId) return;
    setBusy(true);
    const res = await updateDealStageAction({ dealId: deal.id, stageId });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Deal stage updated.");
    router.refresh();
  };

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/deals"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Deals
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {deal.dealNumber}
            </h1>
            <Badge variant="outline" className="capitalize">
              {deal.dealType}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Client: {deal.clientName} · Created {fmtDate(deal.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-56">
            <SearchableSelect
              options={stageOptions}
              value={stageId}
              onValueChange={setStageId}
              placeholder="Select stage..."
              searchPlaceholder="Search stage..."
            />
          </div>
          <Button
            size="sm"
            disabled={busy || !stageId || stageId === deal.stageId}
            onClick={handleStageSave}
          >
            <Save className="w-4 h-4 mr-1.5" /> Update Stage
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Gross Premium
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {fmtPKR(Number(deal.grossPremium))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Net Premium
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {fmtPKR(Number(deal.netPremium))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Tagged Business
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {fmtPKR(Number(deal.taggedPremium ?? 0))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase text-muted-foreground">
              Base Snapshot
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold">
            {deal.basePercentage ?? "13"}%
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Policy &amp; Attribution</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Insurer</div>
            <div className="font-medium mt-0.5">{deal.companyName}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Insurance Type</div>
            <div className="font-medium mt-0.5">{deal.typeName}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Policy Number</div>
            <div className="font-medium mt-0.5">
              {deal.policyNumber ?? "—"}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">
              Assigned DO (Producer)
            </div>
            <div className="font-medium mt-0.5">{deal.doName}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Team Lead</div>
            <div className="font-medium mt-0.5">{deal.teamLeadName}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Commission %</div>
            <div className="font-medium mt-0.5">
              {deal.commissionPercentage}%
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Installments ({installments.length})
          </CardTitle>
        </CardHeader>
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
              {installments.map((inst) => (
                <tr key={inst.id}>
                  <td className="px-4 py-2.5">{inst.installmentNumber}</td>
                  <td className="px-4 py-2.5">{inst.label ?? "Installment"}</td>
                  <td className="px-4 py-2.5">{fmtDate(inst.dueDate)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {fmtPKR(Number(inst.grossPremium))}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {fmtPKR(Number(inst.paidAmount))}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant="outline" className="capitalize">
                      {inst.paymentStatus}
                    </Badge>
                  </td>
                </tr>
              ))}
              {installments.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    Single-payment deal (no separate installments).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
