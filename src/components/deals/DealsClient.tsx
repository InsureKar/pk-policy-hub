"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fmtDate, fmtPKR } from "@/lib/format";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import { Plus, Search } from "lucide-react";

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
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
  }, [deals, search, clientId, companyId, stageId, doId]);

  return (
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

      {/* Filters using SearchableSelect for all dynamic database dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Deal #, Client..."
            className="pl-9 h-9"
          />
        </div>
        <SearchableSelect
          options={[{ value: "all", label: "All Clients" }, ...clientOptions]}
          value={clientId}
          onValueChange={setClientId}
          placeholder="Filter by Client"
          searchPlaceholder="Search client..."
        />
        <SearchableSelect
          options={[{ value: "all", label: "All Insurers" }, ...companyOptions]}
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

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Deal #</th>
                <th className="text-left px-4 py-3">Client</th>
                <th className="text-left px-4 py-3">Insurer</th>
                <th className="text-left px-4 py-3">Stage</th>
                <th className="text-left px-4 py-3">Assigned DO</th>
                <th className="text-right px-4 py-3">Gross Premium</th>
                <th className="text-right px-4 py-3">Tagged Premium</th>
                <th className="text-left px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/deals/${d.id}`}
                      className="text-primary hover:underline"
                    >
                      {d.dealNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{d.clientName}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {d.companyName}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{d.stageName}</Badge>
                  </td>
                  <td className="px-4 py-3">{d.doName}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {fmtPKR(Number(d.grossPremium))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {fmtPKR(Number(d.taggedPremium ?? 0))}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {fmtDate(d.createdAt)}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No deals match your filters.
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
