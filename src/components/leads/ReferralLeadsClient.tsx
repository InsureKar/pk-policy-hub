"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtDate, fmtPKR } from "@/lib/format";
import { SearchableSelect, type SearchableOption } from "@/components/shared/SearchableSelect";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SearchInput, SortableHead, type SortDirection } from "@/components/shared/TableControls";
import {
  assignLeadsToDoAction,
  assignLeadsToTeamLeadAction,
  convertReferralLeadToClientAction,
} from "@/actions/leads.actions";
import { toast } from "sonner";
import { ArrowRightCircle, Upload, UserCheck, X } from "lucide-react";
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

type SortKey = "partner" | "estimatedPremium" | "createdAt";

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
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetTlId, setTargetTlId] = useState("");
  const [targetDoId, setTargetDoId] = useState("");
  const [busy, setBusy] = useState(false);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "partner" ? "asc" : "desc");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = leads.filter((l) => {
      if (isAdminOrMgmt && partnerFilter !== "all" && l.referralPartnerName !== partnerFilter) {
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

    return [...list].sort((a, b) => {
      const factor = sortDir === "asc" ? 1 : -1;
      if (sortKey === "partner") {
        return a.referralPartnerName.localeCompare(b.referralPartnerName) * factor;
      }
      if (sortKey === "estimatedPremium") {
        return (Number(a.estimatedPremium ?? 0) - Number(b.estimatedPremium ?? 0)) * factor;
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * factor;
    });
  }, [leads, isAdminOrMgmt, partnerFilter, statusFilter, search, sortKey, sortDir]);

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
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
    toast.success(`Assigned ${res.data?.assignedCount} leads to DO ${res.data?.doName}.`);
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
    <TooltipProvider delayDuration={150}>
      <div className="p-6 max-w-[1440px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Referral Leads</h1>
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
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search client, phone, or partner..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
            {isAdminOrMgmt && (
              <SearchableSelect
                options={[{ value: "all", label: "All Referral Partners" }, ...partnerOptions]}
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
        </div>

        {/* Bulk Assignment Bar (Admin/Management -> TL, or TL -> DO) */}
        {(isAdminOrMgmt || isTeamLead) && selectedIds.length > 0 && (
          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="py-3 px-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium tabular-nums">
                <span>{selectedIds.length} lead(s) selected</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-full"
                  onClick={() => setSelectedIds([])}
                  aria-label="Clear selected leads"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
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
                      className="rounded-full"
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
                      variant="outline"
                      className="rounded-full"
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
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {(isAdminOrMgmt || isTeamLead) && (
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allFilteredSelected}
                        onCheckedChange={toggleAll}
                        aria-label="Select all visible leads"
                      />
                    </TableHead>
                  )}
                  <SortableHead
                    label="Referral Partner"
                    active={sortKey === "partner"}
                    direction={sortDir}
                    onSort={() => toggleSort("partner")}
                  />
                  <TableHead>Client Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <SortableHead
                    label="Est. Premium"
                    align="right"
                    active={sortKey === "estimatedPremium"}
                    direction={sortDir}
                    onSort={() => toggleSort("estimatedPremium")}
                  />
                  <TableHead>Status</TableHead>
                  <TableHead>Team Lead</TableHead>
                  <TableHead>Assigned DO</TableHead>
                  <SortableHead
                    label="Uploaded"
                    active={sortKey === "createdAt"}
                    direction={sortDir}
                    onSort={() => toggleSort("createdAt")}
                  />
                  <TableHead className="text-right w-16">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((l) => {
                  const isSelected = selectedIds.includes(l.id);
                  return (
                    <TableRow key={l.id} data-state={isSelected ? "selected" : undefined}>
                      {(isAdminOrMgmt || isTeamLead) && (
                        <TableCell>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleOne(l.id)}
                            aria-label={`Select lead ${l.clientName}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-semibold text-foreground">
                        {l.referralPartnerName}
                      </TableCell>
                      <TableCell className="font-medium">{l.clientName}</TableCell>
                      <TableCell className="tabular-nums">{l.phone}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.estimatedPremium ? fmtPKR(Number(l.estimatedPremium)) : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={l.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{l.teamLeadName}</TableCell>
                      <TableCell className="text-muted-foreground">{l.doName}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {fmtDate(l.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {l.status !== "converted" ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                disabled={busy}
                                onClick={() => handleConvert(l.id)}
                                aria-label={`Convert ${l.clientName} to client`}
                              >
                                <ArrowRightCircle className="w-4 h-4 text-primary" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Convert to Client</TooltipContent>
                          </Tooltip>
                        ) : (
                          <StatusBadge status="converted" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filtered.length === 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={10} className="text-center py-12 text-muted-foreground">
                      No referral leads found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}
