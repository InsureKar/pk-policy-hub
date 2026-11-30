"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPKR } from "@/lib/format";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/shared/SearchableSelect";
import {
  matchesProductionScope,
  type ProductionScope,
} from "@/lib/services/production-attribution.service";
import {
  computeUnifiedFinancialMetrics,
  type FinancialDealInput,
  type FinancialInstallmentInput,
} from "@/lib/services/financial-metrics.service";
import {
  Briefcase,
  CheckCircle2,
  XCircle,
  Activity,
  BadgePercent,
  Coins,
  Wallet,
} from "lucide-react";

export interface DashboardDealRow extends FinancialDealInput {
  dealNumber: string;
  assignedDoId: string | null;
  teamLeadId: string | null;
  teamId: string | null;
  createdAt: string;
}

interface DashboardClientProps {
  role: "admin" | "management" | "team_lead" | "do";
  currentUserId: string;
  currentTeamId: string | null;
  deals: DashboardDealRow[];
  installments: FinancialInstallmentInput[];
  staffOptions: SearchableOption[];
  defaultBasePercentage: string;
}

type FilterMode =
  | "all"
  | "my_personal"
  | "team_do_rollup"
  | "specific_do";

export function DashboardClient({
  role,
  currentUserId,
  currentTeamId,
  deals,
  installments,
  staffOptions,
  defaultBasePercentage,
}: DashboardClientProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>(
    role === "do" ? "my_personal" : "all",
  );
  const [selectedDoId, setSelectedDoId] = useState<string>("");

  const installmentsMap = useMemo(() => {
    const map = new Map<string, FinancialInstallmentInput[]>();
    for (const inst of installments) {
      const list = map.get(inst.dealId) ?? [];
      list.push(inst);
      map.set(inst.dealId, list);
    }
    return map;
  }, [installments]);

  const productionScope = useMemo<ProductionScope>(() => {
    if (role === "do" || filterMode === "my_personal") {
      return role === "team_lead"
        ? { type: "team_lead_personal", teamLeadId: currentUserId }
        : { type: "do_personal", doId: currentUserId };
    }
    if (filterMode === "team_do_rollup") {
      return {
        type: "team_subordinate_rollup",
        teamLeadId: currentUserId,
        teamId: currentTeamId ?? undefined,
      };
    }
    if (filterMode === "specific_do" && selectedDoId) {
      return { type: "do_personal", doId: selectedDoId };
    }
    return { type: "all" };
  }, [role, filterMode, selectedDoId, currentUserId, currentTeamId]);

  const filteredDeals = useMemo(
    () => deals.filter((d) => matchesProductionScope(d, productionScope)),
    [deals, productionScope],
  );

  const metrics = useMemo(
    () =>
      computeUnifiedFinancialMetrics(
        filteredDeals,
        installmentsMap,
        defaultBasePercentage,
      ),
    [filteredDeals, installmentsMap, defaultBasePercentage],
  );

  const modeOptions: SearchableOption[] = useMemo(() => {
    const base: SearchableOption[] = [
      { value: "all", label: "All Authorized Business" },
      { value: "my_personal", label: "My Personal Production (Direct Sales)" },
    ];
    if (role === "team_lead" || role === "admin" || role === "management") {
      base.push({
        value: "team_do_rollup",
        label: "Team DO Production (Excludes Team Lead Direct)",
      });
      base.push({ value: "specific_do", label: "Filter by Specific DO / Agent" });
    }
    return base;
  }, [role]);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Business overview, won production &amp; tagged premium parity.
          </p>
        </div>

        {role !== "do" && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-64">
              <SearchableSelect
                options={modeOptions}
                value={filterMode}
                onValueChange={(v) => setFilterMode(v as FilterMode)}
                placeholder="Select attribution view..."
                searchPlaceholder="Search filter mode..."
              />
            </div>

            {filterMode === "specific_do" && (
              <div className="w-64">
                <SearchableSelect
                  options={staffOptions}
                  value={selectedDoId}
                  onValueChange={setSelectedDoId}
                  placeholder="Select DO / Sales Agent..."
                  searchPlaceholder="Search DO by name or email..."
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Primary KPI Grid — Preserved Exact Card Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Total Deals
            </CardTitle>
            <Briefcase className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredDeals.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics.activeCount} active · {metrics.wonCount} won ·{" "}
              {metrics.lostCount} lost
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Won Gross Premium
            </CardTitle>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {fmtPKR(Number(metrics.wonGrossPremium))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Net Won: {fmtPKR(Number(metrics.wonNetPremium))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Won Tagged Business
            </CardTitle>
            <BadgePercent className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {fmtPKR(Number(metrics.wonTaggedPremium))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Exact Net × Base % ({defaultBasePercentage}% default)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Active Pipeline Gross
            </CardTitle>
            <Wallet className="w-4 h-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {fmtPKR(Number(metrics.activeGrossPremium))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Tagged Pipeline: {fmtPKR(Number(metrics.activeTaggedPremium))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Stage Status Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <div className="text-xs uppercase text-muted-foreground">
                Active Deals
              </div>
              <div className="text-xl font-semibold mt-1">
                {metrics.activeCount}
              </div>
            </div>
            <Activity className="w-5 h-5 text-blue-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <div className="text-xs uppercase text-muted-foreground">
                Won Deals
              </div>
              <div className="text-xl font-semibold mt-1">
                {metrics.wonCount}
              </div>
            </div>
            <Coins className="w-5 h-5 text-emerald-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <div className="text-xs uppercase text-muted-foreground">
                Lost Deals
              </div>
              <div className="text-xl font-semibold mt-1">
                {metrics.lostCount}
              </div>
            </div>
            <XCircle className="w-5 h-5 text-rose-500" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
