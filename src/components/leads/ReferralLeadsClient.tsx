"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { fmtDate, fmtPKR } from "@/lib/format";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import {
  assignLeadsToDoAction,
  assignLeadsToTeamLeadAction,
  convertReferralLeadToClientAction,
} from "@/actions/leads.actions";
import { toast } from "sonner";
import { Search, Upload, UserCheck, ArrowRightCircle } from "lucide-react";
import type { UserRole } from "@/lib/rbac";

export interface ReferralLeadItem {
  id: string;
  referralPartnerName: string;
  clientName: string;
  phone: string;
  email: string | null;
  nationalIdCnic: string | null;
  estimatedPremium: string | null;
  status: string;
  assignedTeamLeadId: string | null;
  teamLeadName: string;
  assignedDoId: string | null;
  doName: string;
  createdAt: string;
}

interface ReferralLeadsClientProps {
  role: UserRole;
  leads: ReferralLeadItem[];
  partnerOptions: SearchableOption[];
  teamLeadOptions: SearchableOption[];
  doOptions: SearchableOption[];
}

export function ReferralLeadsClient({
  role,
  leads,
  partnerOptions,
  teamLeadOptions,
  doOptions,
}: ReferralLeadsClientProps) {
  const router = useRouter();
  const isAdminOrMgmt = role === "admin" || role === "management";
  const isTeamLead = role === "team_lead";

  const [search, setSearch] = useState("");
  const [partnerFilter, setPartnerFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetTlId, setTargetTlId] = useState("");
  const [targetDoId, setTargetDoId] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (
        isAdminOrMgmt &&
        partnerFilter !== "all" &&
        l.referralPartnerName !== partnerFilter
      ) {
        return false;
      }
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (
        q &&
        !l.clientName.toLowerCase().includes(q) &&
        !l.phone.toLowerCase().includes(q) &&
        !l.referralPartnerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, isAdminOrMgmt, partnerFilter, statusFilter, search]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((l) => selectedIds.includes(l.id));

  const toggleAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((l) => l.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAssignToTeamLead = async () => {
    if (!targetTlId || selectedIds.length === 0) return;
    setBusy(true);
    const res = await assignLeadsToTeamLeadAction({
      leadIds: selectedIds,
      teamLeadId: targetTlId,
    });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Assigned ${res.data?.assignedCount} leads to Team Lead ${res.data?.teamLeadName}.`,
    );
    setSelectedIds([]);
    router.refresh();
  };

  const handleAssignToDo = async () => {
    if (!targetDoId || selectedIds.length === 0) return;
    setBusy(true);
    const res = await assignLeadsToDoAction({
      leadIds: selectedIds,
      doId: targetDoId,
    });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Assigned ${res.data?.assignedCount} leads to DO ${res.data?.doName}.`,
    );
    setSelectedIds([]);
    router.refresh();
  };

  const handleConvert = async (leadId: string) => {
    setBusy(true);
    const res = await convertReferralLeadToClientAction(leadId);
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Lead converted to Client profile.");
    router.refresh();
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Referral Leads
          </h1>
          <p className="text-sm text-muted-foreground">
            {isAdminOrMgmt
              ? "Filter by referral partner and assign leads to Team Leads."
              : isTeamLead
                ? "Assign your team's referral leads to subordinate DOs."
                : "Your assigned referral leads ready for conversion."}
          </p>
        </div>
        {isAdminOrMgmt && (
          <Link href="/leads/referral/upload">
            <Button size="sm">
              <Upload className="w-4 h-4 mr-1.5" /> Bulk Upload Leads
            </Button>
          </Link>
        )}
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, phone..."
            className="pl-9 h-9"
          />
        </div>

        {/* Partner Filter — strictly for Admin & Management */}
        {isAdminOrMgmt && (
          <SearchableSelect
            options={[
              { value: "all", label: "All Referral Partners" },
              ...partnerOptions,
            ]}
            value={partnerFilter}
            onValueChange={setPartnerFilter}
            placeholder="Filter by Referral Partner"
            searchPlaceholder="Search partner name..."
          />
        )}

        <SearchableSelect
          options={[
            { value: "all", label: "All Statuses" },
            { value: "unassigned", label: "Unassigned" },
            { value: "assigned_to_team", label: "Assigned to Team Lead" },
            { value: "assigned_to_do", label: "Assigned to DO" },
            { value: "converted", label: "Converted" },
          ]}
          value={statusFilter}
          onValueChange={setStatusFilter}
          placeholder="Filter by Status"
        />
      </div>

      {/* Bulk Assignment Bar (Admin/Management -> TL, or TL -> DO) */}
      {(isAdminOrMgmt || isTeamLead) && selectedIds.length > 0 && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3 px-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-medium">
              {selectedIds.length} lead(s) selected
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdminOrMgmt && (
                <>
                  <div className="w-64">
                    <SearchableSelect
                      options={teamLeadOptions}
                      value={targetTlId}
                      onValueChange={setTargetTlId}
                      placeholder="Select Team Lead..."
                      searchPlaceholder="Search Team Lead..."
                    />
                  </div>
                  <Button
                    size="sm"
                    disabled={!targetTlId || busy}
                    onClick={handleAssignToTeamLead}
                  >
                    <UserCheck className="w-4 h-4 mr-1.5" /> Assign to Team Lead
                  </Button>
                </>
              )}

              {(isTeamLead || isAdminOrMgmt) && doOptions.length > 0 && (
                <>
                  <div className="w-64">
                    <SearchableSelect
                      options={doOptions}
                      value={targetDoId}
                      onValueChange={setTargetDoId}
                      placeholder="Select Subordinate DO..."
                      searchPlaceholder="Search DO..."
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!targetDoId || busy}
                    onClick={handleAssignToDo}
                  >
                    <UserCheck className="w-4 h-4 mr-1.5" /> Assign to DO
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Leads Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                {(isAdminOrMgmt || isTeamLead) && (
                  <th className="px-4 py-3 w-10">
                    <Checkbox
                      checked={allFilteredSelected}
                      onCheckedChange={toggleAll}
                    />
                  </th>
                )}
                <th className="text-left px-4 py-3">Referral Partner</th>
                <th className="text-left px-4 py-3">Client Name</th>
                <th className="text-left px-4 py-3">Phone</th>
                <th className="text-right px-4 py-3">Est. Premium</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Team Lead</th>
                <th className="text-left px-4 py-3">Assigned DO</th>
                <th className="text-left px-4 py-3">Uploaded</th>
                <th className="text-right px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((l) => (
                <tr key={l.id} className="hover:bg-muted/30 transition-colors">
                  {(isAdminOrMgmt || isTeamLead) && (
                    <td className="px-4 py-3">
                      <Checkbox
                        checked={selectedIds.includes(l.id)}
                        onCheckedChange={() => toggleOne(l.id)}
                      />
                    </td>
                  )}
                  <td className="px-4 py-3 font-medium">
                    {l.referralPartnerName}
                  </td>
                  <td className="px-4 py-3">{l.clientName}</td>
                  <td className="px-4 py-3">{l.phone}</td>
                  <td className="px-4 py-3 text-right">
                    {l.estimatedPremium
                      ? fmtPKR(Number(l.estimatedPremium))
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="capitalize">
                      {l.status.replace(/_/g, " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {l.teamLeadName}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {l.doName}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {fmtDate(l.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {l.status !== "converted" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleConvert(l.id)}
                      >
                        <ArrowRightCircle className="w-4 h-4 mr-1" /> Convert
                      </Button>
                    ) : (
                      <span className="text-xs text-emerald-600 font-medium">
                        Converted
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No referral leads found.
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
