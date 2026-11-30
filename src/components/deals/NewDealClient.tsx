"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Decimal from "decimal.js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import { createDealAction } from "@/actions/deals.actions";
import { fmtPKR } from "@/lib/format";
import { toast } from "sonner";
import { ArrowLeft, Save } from "lucide-react";

interface NewDealClientProps {
  role: "admin" | "management" | "team_lead" | "do";
  currentUserId: string;
  defaultBasePercentage: string;
  clientOptions: SearchableOption[];
  companyOptions: SearchableOption[];
  typeOptions: SearchableOption[];
  stageOptions: SearchableOption[];
  sourceOptions: SearchableOption[];
  doOptions: SearchableOption[];
}

export function NewDealClient({
  role,
  currentUserId,
  defaultBasePercentage,
  clientOptions,
  companyOptions,
  typeOptions,
  stageOptions,
  sourceOptions,
  doOptions,
}: NewDealClientProps) {
  const router = useRouter();
  const [submissionKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);

  const [dealType, setDealType] = useState<"fresh" | "renewal">("fresh");
  const [clientId, setClientId] = useState("");
  const [stageId, setStageId] = useState(stageOptions[0]?.value ?? "");
  const [companyId, setCompanyId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [assignedDoId, setAssignedDoId] = useState(
    role === "do" ? currentUserId : "",
  );
  const [grossPremium, setGrossPremium] = useState("0");
  const [netPremium, setNetPremium] = useState("0");
  const [commissionPct, setCommissionPct] = useState("0");
  const [marketingPct, setMarketingPct] = useState("0");
  const [policyNumber, setPolicyNumber] = useState("");
  const [notes, setNotes] = useState("");

  const taggedPreview = useMemo(() => {
    try {
      const net = new Decimal(netPremium || 0);
      const base = new Decimal(defaultBasePercentage || 13).div(100);
      return net.times(base).toFixed(2);
    } catch {
      return "0.00";
    }
  }, [netPremium, defaultBasePercentage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!clientId || !stageId) {
      toast.error("Please select both a Client and a Deal Stage.");
      return;
    }

    setBusy(true);
    const res = await createDealAction({
      submissionKey,
      dealType,
      clientId,
      stageId,
      insuranceCompanyId: companyId || null,
      insuranceTypeId: typeId || null,
      sourceId: sourceId || null,
      assignedDoId: assignedDoId || null,
      grossPremium,
      netPremium,
      commissionPercentage: commissionPct,
      marketingBudgetPercentage: marketingPct,
      policyNumber: policyNumber || null,
      notes: notes || null,
    });
    setBusy(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`Deal ${res.data?.dealNumber ?? ""} created successfully.`);
    router.push("/deals");
  };

  return (
    <div className="p-6 max-w-[1000px] mx-auto space-y-6">
      <div>
        <Link
          href="/deals"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Deals
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">New Deal</h1>
        <p className="text-sm text-muted-foreground">
          Create a new policy deal with idempotent submission protection and
          immutable base percentage snapshotting.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Policy &amp; Attribution Details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Deal Type</Label>
              <SearchableSelect
                options={[
                  { value: "fresh", label: "Fresh Business" },
                  { value: "renewal", label: "Renewal Business" },
                ]}
                value={dealType}
                onValueChange={(v) => setDealType(v as "fresh" | "renewal")}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Client *</Label>
              <SearchableSelect
                options={clientOptions}
                value={clientId}
                onValueChange={setClientId}
                placeholder="Select client..."
                searchPlaceholder="Search client by name or phone..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Insurance Company</Label>
              <SearchableSelect
                options={companyOptions}
                value={companyId}
                onValueChange={setCompanyId}
                placeholder="Select insurer..."
                searchPlaceholder="Search insurer..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Insurance Type</Label>
              <SearchableSelect
                options={typeOptions}
                value={typeId}
                onValueChange={setTypeId}
                placeholder="Select product/type..."
                searchPlaceholder="Search insurance type..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Deal Stage *</Label>
              <SearchableSelect
                options={stageOptions}
                value={stageId}
                onValueChange={setStageId}
                placeholder="Select stage..."
                searchPlaceholder="Search stage..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Lead Source</Label>
              <SearchableSelect
                options={sourceOptions}
                value={sourceId}
                onValueChange={setSourceId}
                placeholder="Select lead source..."
                searchPlaceholder="Search source..."
              />
            </div>

            {role !== "do" && (
              <div className="space-y-1.5">
                <Label>Assigned DO (Producer)</Label>
                <SearchableSelect
                  options={doOptions}
                  value={assignedDoId}
                  onValueChange={setAssignedDoId}
                  placeholder="Select DO..."
                  searchPlaceholder="Search DO by name or email..."
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="policyNumber">Policy Number</Label>
              <Input
                id="policyNumber"
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                placeholder="Optional policy #..."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Premium &amp; Commission Figures
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="gross">Gross Premium (PKR) *</Label>
              <Input
                id="gross"
                type="text"
                inputMode="decimal"
                required
                value={grossPremium}
                onChange={(e) => setGrossPremium(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="net">Net Premium (PKR) *</Label>
              <Input
                id="net"
                type="text"
                inputMode="decimal"
                required
                value={netPremium}
                onChange={(e) => setNetPremium(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="commPct">Commission %</Label>
              <Input
                id="commPct"
                type="text"
                inputMode="decimal"
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mktPct">Marketing Budget %</Label>
              <Input
                id="mktPct"
                type="text"
                inputMode="decimal"
                value={marketingPct}
                onChange={(e) => setMarketingPct(e.target.value)}
              />
            </div>

            <div className="md:col-span-2 rounded-md bg-muted/40 border p-3 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Tagged Premium ({defaultBasePercentage}% snapshot)
              </span>
              <span className="font-semibold">
                {fmtPKR(Number(taggedPreview))}
              </span>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional deal remarks..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Link href="/deals">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={busy}>
            <Save className="w-4 h-4 mr-1.5" />
            {busy ? "Saving Deal..." : "Create Deal"}
          </Button>
        </div>
      </form>
    </div>
  );
}
