"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fmtDate, fmtPKR } from "@/lib/format";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  BulkActionBar,
  SearchInput,
  SortableHead,
  type SortDirection,
} from "@/components/shared/TableControls";
import { Download, Eye, Plus } from "lucide-react";

export interface DealListItem {
  id: string;
  dealNumber: string;
  dealType: string;
  clientId: string | null;
  clientName: string;
  stageId: string | null;
  stageName: string;
  companyId: string | null;
  companyName: string;
  assignedDoId: string | null;
  doName: string;
  grossPremium: string;
  taggedPremium: string | null;
  createdAt: string;
}

type SortKey = "clientName" | "grossPremium" | "taggedPremium" | "createdAt";

interface DealsClientProps {
  deals: DealListItem[];
  clientOptions: SearchableOption[];
  companyOptions: SearchableOption[];
  stageOptions: SearchableOption[];
  doOptions: SearchableOption[];
}

export function DealsClient({
  deals,
  clientOptions,
  companyOptions,
  stageOptions,
  doOptions,
}: DealsClientProps) {
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("all");
  const [companyId, setCompanyId] = useState("all");
  const [stageId, setStageId] = useState("all");
  const [doId, setDoId] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "clientName" ? "asc" : "desc");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deals.filter((d) => {
      if (clientId !== "all" && d.clientId !== clientId) return false;
      if (companyId !== "all" && d.companyId !== companyId) return false;
      if (stageId !== "all" && d.stageId !== stageId) return false;
      if (doId !== "all" && d.assignedDoId !== doId) return false;
      if (
        q &&
        !d.dealNumber.toLowerCase().includes(q) &&
        !d.clientName.toLowerCase().includes(q) &&
        !d.companyName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const factor = sortDir === "asc" ? 1 : -1;
      if (sortKey === "clientName") {
        return a.clientName.localeCompare(b.clientName) * factor;
      }
      if (sortKey === "grossPremium") {
        return (Number(a.grossPremium) - Number(b.grossPremium)) * factor;
      }
      if (sortKey === "taggedPremium") {
        return (
          (Number(a.taggedPremium ?? 0) - Number(b.taggedPremium ?? 0)) * factor
        );
      }
      return (
        (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) *
        factor
      );
    });
  }, [deals, search, clientId, companyId, stageId, doId, sortKey, sortDir]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((d) => selectedIds.has(d.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((d) => d.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportSelected = () => {
    const rows = filtered.filter((d) => selectedIds.has(d.id));
    const header = [
      "Deal #",
      "Client",
      "Insurer",
      "Stage",
      "Assigned DO",
      "Gross Premium",
      "Tagged Premium",
      "Created",
    ];
    const csv = [
      header.join(","),
      ...rows.map((r) =>
        [
          r.dealNumber,
          `"${r.clientName.replace(/"/g, '""')}"`,
          `"${r.companyName.replace(/"/g, '""')}"`,
          `"${r.stageName.replace(/"/g, '""')}"`,
          `"${r.doName.replace(/"/g, '""')}"`,
          r.grossPremium,
          r.taggedPremium ?? "0",
          fmtDate(r.createdAt),
        ].join(","),
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insurekar-deals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="p-6 max-w-[1440px] mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Deals</h1>
            <p className="text-sm text-muted-foreground">
              {filtered.length} deals visible in your scope.
            </p>
          </div>
          <Link href="/deals/new">
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1.5" /> New Deal
            </Button>
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search deal #, client name, or insurer..."
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <SearchableSelect
              options={[{ value: "all", label: "All Clients" }, ...clientOptions]}
              value={clientId}
              onValueChange={setClientId}
              placeholder="Filter by Client"
              searchPlaceholder="Search client..."
            />
            <SearchableSelect
              options={[
                { value: "all", label: "All Insurers" },
                ...companyOptions,
              ]}
              value={companyId}
              onValueChange={setCompanyId}
              placeholder="Filter by Insurer"
              searchPlaceholder="Search insurer..."
            />
            <SearchableSelect
              options={[{ value: "all", label: "All Stages" }, ...stageOptions]}
              value={stageId}
              onValueChange={setStageId}
              placeholder="Filter by Stage"
              searchPlaceholder="Search stage..."
            />
            <SearchableSelect
              options={[{ value: "all", label: "All Agents (DO)" }, ...doOptions]}
              value={doId}
              onValueChange={setDoId}
              placeholder="Filter by DO"
              searchPlaceholder="Search DO..."
            />
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={toggleAllVisible}
                      aria-label="Select all visible deals"
                    />
                  </TableHead>
                  <TableHead>Deal #</TableHead>
                  <SortableHead
                    label="Client"
                    active={sortKey === "clientName"}
                    direction={sortDir}
                    onSort={() => toggleSort("clientName")}
                  />
                  <TableHead>Insurer</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Assigned DO</TableHead>
                  <SortableHead
                    label="Gross Premium"
                    align="right"
                    active={sortKey === "grossPremium"}
                    direction={sortDir}
                    onSort={() => toggleSort("grossPremium")}
                  />
                  <SortableHead
                    label="Tagged Premium"
                    align="right"
                    active={sortKey === "taggedPremium"}
                    direction={sortDir}
                    onSort={() => toggleSort("taggedPremium")}
                  />
                  <SortableHead
                    label="Created"
                    active={sortKey === "createdAt"}
                    direction={sortDir}
                    onSort={() => toggleSort("createdAt")}
                  />
                  <TableHead className="text-right w-16">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((d) => {
                  const isSelected = selectedIds.has(d.id);
                  return (
                    <TableRow
                      key={d.id}
                      data-state={isSelected ? "selected" : undefined}
                    >
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleRow(d.id)}
                          aria-label={`Select deal ${d.dealNumber}`}
                        />
                      </TableCell>
                      <TableCell className="font-semibold">
                        <Link
                          href={`/deals/${d.id}`}
                          className="text-primary hover:underline"
                        >
                          {d.dealNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">
                        {d.clientName}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {d.companyName}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={d.stageName} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {d.doName}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {fmtPKR(Number(d.grossPremium))}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {fmtPKR(Number(d.taggedPremium ?? 0))}
                      </TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {fmtDate(d.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                            >
                              <Link href={`/deals/${d.id}`}>
                                <Eye className="h-4 w-4" />
                                <span className="sr-only">
                                  View deal {d.dealNumber}
                                </span>
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>View deal</TooltipContent>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filtered.length === 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={10}
                      className="text-center py-12 text-muted-foreground"
                    >
                      No deals match your filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <BulkActionBar
          selectedCount={selectedIds.size}
          onClear={() => setSelectedIds(new Set())}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full gap-1.5"
            onClick={handleExportSelected}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </BulkActionBar>
      </div>
    </TooltipProvider>
  );
}
