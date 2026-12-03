import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { fmtPKR, fmtDate } from "@/lib/format";
import { calculateDealFinancials } from "@/lib/calc";
import { useVisibilityScope, isVisibleRow } from "@/lib/visibility";
import { Circle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { StageMultiSelect, stageCategory, CATEGORY_LABEL } from "@/components/StageMultiSelect";

type Props = {
  defaultFrom?: string;
  defaultTo?: string;
  lockUserId?: string;
  title?: string;
  onFilteredDealIdsChange?: (dealIds: string[]) => void;
};

type Mode = "month" | "quarter" | "year";

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i),
  label: new Date(2000, i, 1).toLocaleString("en-US", { month: "long" }),
}));

const QUARTERS = [
  { value: "1", label: "Q1 (Jan – Mar)", start: 0, end: 2 },
  { value: "2", label: "Q2 (Apr – Jun)", start: 3, end: 5 },
  { value: "3", label: "Q3 (Jul – Sep)", start: 6, end: 8 },
  { value: "4", label: "Q4 (Oct – Dec)", start: 9, end: 11 },
];

function rangeFor(mode: Mode, year: number, month: number, quarter: string) {
  let startM = 0;
  let endM = 11;
  if (mode === "month") { startM = month; endM = month; }
  else if (mode === "quarter") {
    const q = QUARTERS.find((x) => x.value === quarter)!;
    startM = q.start; endM = q.end;
  } else if (mode === "year" && month >= 0) { startM = month; endM = month; }
  const start = new Date(year, startM, 1);
  const end = new Date(year, endM + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

export function PipelineFunnel({ lockUserId, title, onFilteredDealIdsChange }: Props) {
  const scope = useVisibilityScope();
  const now = new Date();
  const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 4 + i);

  const [modeDraft, setModeDraft] = useState<Mode>("year");
  const [yearDraft, setYearDraft] = useState<number>(now.getFullYear());
  const [monthDraft, setMonthDraft] = useState<number>(now.getMonth());
  const [yearMonthDraft, setYearMonthDraft] = useState<string>("all"); // month picker inside year mode
  const [quarterDraft, setQuarterDraft] = useState<string>(String(Math.floor(now.getMonth() / 3) + 1));
  const [userDraft, setUserDraft] = useState<string>(lockUserId ?? "all");
  const [stagesDraft, setStagesDraft] = useState<string[]>([]);
  const [drill, setDrill] = useState<{ title: string; subtitle: string; deals: any[] } | null>(null);

  const [applied, setApplied] = useState({
    mode: "year" as Mode,
    year: now.getFullYear(),
    month: -1,
    quarter: String(Math.floor(now.getMonth() / 3) + 1),
    userId: lockUserId ?? "all",
    stageIds: [] as string[],
  });

  const { data } = useQuery({
    queryKey: ["pipeline-funnel"],
    queryFn: async () => {
      const [deals, stages, profiles, inst, clients, companies, types] = await Promise.all([
        supabase.from("deals").select("id, deal_number, client_id, insurance_company_id, insurance_type_id, gross_premium, net_premium, tagged_premium, policy_start_date, payment_receive_date, stage_id, assigned_do_id, team_lead_id, created_at, deal_type, payment_schedule, base_percentage"),
        supabase.from("deal_stages").select("id, name, sort_order, is_won, is_lost").order("sort_order"),
        supabase.from("profiles").select("id, full_name"),
        supabase.from("deal_installments" as any).select("deal_id, amount, gross_premium, net_premium, commission_percentage, marketing_budget, loading, b2b_commission, paid_amount, paid_date, payment_receive_date, due_date, payment_status"),
        supabase.from("clients").select("id, company_name, full_name"),
        supabase.from("insurance_companies").select("id, name"),
        supabase.from("insurance_types").select("id, name"),
      ]);
      return {
        deals: deals.data ?? [],
        stages: stages.data ?? [],
        profiles: profiles.data ?? [],
        installments: (inst.data ?? []) as any[],
        clients: clients.data ?? [],
        companies: companies.data ?? [],
        types: types.data ?? [],
      };
    },

  });

  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of (data?.profiles ?? []) as any[]) m.set(p.id, p.full_name);
    return m;
  }, [data?.profiles]);

  const clientOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of (data?.clients ?? []) as any[]) m.set(c.id, c.company_name || c.full_name || "—");
    return m;
  }, [data?.clients]);

  const companyOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of (data?.companies ?? []) as any[]) m.set(c.id, c.name);
    return m;
  }, [data?.companies]);

  const typeOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of (data?.types ?? []) as any[]) m.set(t.id, t.name);
    return m;
  }, [data?.types]);

  const stageNameOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of (data?.stages ?? []) as any[]) m.set(s.id, s.name);
    return m;
  }, [data?.stages]);

  const visibleProfiles = useMemo(
    () => (data?.profiles ?? []).filter((p: any) => scope.all || scope.ids.includes(p.id)),
    [data, scope.all, scope.ids],
  );

  const range = useMemo(
    () => rangeFor(applied.mode, applied.year, applied.month, applied.quarter),
    [applied],
  );

  /** Custom ("set your own plan") deals are reported per instalment. */
  const customDealIds = useMemo(
    () => new Set(
      (data?.deals ?? [])
        .filter((d: any) => String(d.payment_schedule ?? "").toLowerCase().startsWith("custom"))
        .map((d: any) => d.id),
    ),
    [data?.deals],
  );

  const baseOf = useMemo(() => {
    const m = new Map<string, number | undefined>();
    for (const d of (data?.deals ?? []) as any[]) m.set(d.id, d.base_percentage ?? undefined);
    return m;
  }, [data?.deals]);

  // Instalment-based deals: only the instalments actually marked paid count as won
  // business; everything still due is reported as Outstanding Premium.
  const insByDeal = useMemo(() => {
    const m = new Map<string, { paid: number; due: number }>();
    for (const r of (data?.installments ?? [])) {
      const e = m.get(r.deal_id) ?? { paid: 0, due: 0 };
      const isPaid = r.payment_status === "paid" || (!r.payment_status && Number(r.paid_amount || 0) > 0);
      const value = Number(r.gross_premium || 0) || Number(r.amount || 0);
      if (isPaid) e.paid += Number(r.paid_amount || 0) || value;
      else e.due += value;
      m.set(r.deal_id, e);
    }
    return m;
  }, [data?.installments]);

  /** The date a paid instalment belongs to — its actual payment date. */
  const paidDateOf = (r: any) => {
    const raw = r.paid_date || r.payment_receive_date || r.due_date;
    if (!raw) return null;
    const s = String(raw);
    const d = /^\d{4}-\d{2}-\d{2}/.test(s) ? new Date(`${s.slice(0, 10)}T00:00:00`) : new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };

  /**
   * Custom plans: each paid instalment keeps its own commission and its own
   * Tagged Premium, and is reported in the month of its own payment date.
   */
  const customPaidTagged = useMemo(() => {
    const m = new Map<string, { tagged: number; date: Date | null }[]>();
    for (const r of (data?.installments ?? [])) {
      if (!customDealIds.has(r.deal_id)) continue;
      const isPaid = r.payment_status === "paid" || (!r.payment_status && Number(r.paid_amount || 0) > 0);
      if (!isPaid) continue;
      const gross = Number(r.gross_premium || 0);
      const mktPct = gross > 0 ? (Number(r.marketing_budget || 0) / gross) * 100 : 0;
      const f = calculateDealFinancials({
        gross_premium: gross,
        net_premium: Number(r.net_premium || 0),
        commission_percentage: Number(r.commission_percentage || 0),
        marketing_budget_percentage: mktPct,
        loading: Number(r.loading || 0),
        b2b_commission: Number(r.b2b_commission || 0),
        base_percentage: baseOf.get(r.deal_id),
      });
      const list = m.get(r.deal_id) ?? [];
      list.push({ tagged: f.tagged_premium, date: paidDateOf(r) });
      m.set(r.deal_id, list);
    }
    return m;
  }, [data?.installments, customDealIds, baseOf]);

  /**
   * Quarterly / Bi-Annual / other instalment deals: each paid instalment's
   * paid amount (unchanged calculation) reported under its own paid date.
   */
  const planPaidDated = useMemo(() => {
    const m = new Map<string, { value: number; date: Date | null }[]>();
    for (const r of (data?.installments ?? [])) {
      if (customDealIds.has(r.deal_id)) continue;
      const isPaid = r.payment_status === "paid" || (!r.payment_status && Number(r.paid_amount || 0) > 0);
      if (!isPaid) continue;
      const value = Number(r.paid_amount || 0) || Number(r.gross_premium || 0) || Number(r.amount || 0);
      const list = m.get(r.deal_id) ?? [];
      list.push({ value, date: paidDateOf(r) });
      m.set(r.deal_id, list);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.installments, customDealIds]);

  const planPaidInRange = (dealId: string) =>
    (planPaidDated.get(dealId) ?? []).reduce(
      (a, x) => a + (x.date && x.date >= range.start && x.date <= range.end ? x.value : 0),
      0,
    );

  /**
   * Quarterly / Bi-Annual / other instalment deals: the existing Tagged
   * Premium of each paid instalment, reported under its own paid date.
   */
  const planPaidTaggedDated = useMemo(() => {
    const m = new Map<string, { tagged: number; date: Date | null }[]>();
    for (const r of (data?.installments ?? [])) {
      if (customDealIds.has(r.deal_id)) continue;
      const isPaid = r.payment_status === "paid" || (!r.payment_status && Number(r.paid_amount || 0) > 0);
      if (!isPaid) continue;
      const gross = Number(r.gross_premium || 0);
      const mktPct = gross > 0 ? (Number(r.marketing_budget || 0) / gross) * 100 : 0;
      const f = calculateDealFinancials({
        gross_premium: gross,
        net_premium: Number(r.net_premium || 0),
        commission_percentage: Number(r.commission_percentage || 0),
        marketing_budget_percentage: mktPct,
        loading: Number(r.loading || 0),
        b2b_commission: Number(r.b2b_commission || 0),
        base_percentage: baseOf.get(r.deal_id),
      });
      const list = m.get(r.deal_id) ?? [];
      list.push({ tagged: f.tagged_premium, date: paidDateOf(r) });
      m.set(r.deal_id, list);
    }
    return m;
  }, [data?.installments, customDealIds, baseOf]);

  /** Tagged Premium of the paid instalments inside the selected period. */
  const planPaidTaggedInRange = (dealId: string) =>
    (planPaidTaggedDated.get(dealId) ?? []).reduce(
      (a, x) => a + (x.date && x.date >= range.start && x.date <= range.end ? x.tagged : 0),
      0,
    );

  /** Tagged Premium of the custom instalments paid inside the selected period. */
  const customWonInRange = (dealId: string) =>
    (customPaidTagged.get(dealId) ?? []).reduce(
      (a, x) => a + (x.date && x.date >= range.start && x.date <= range.end ? x.tagged : 0),
      0,
    );

  const filteredDeals = useMemo(() => {
    return (data?.deals ?? []).filter((d: any) => {
      if (!isVisibleRow(d, scope)) return false;
      // Single-payment deals (Annually / no schedule) are placed in the month
      // their payment was received; until then, by their creation date.
      const single = !customDealIds.has(d.id) && !planPaidDated.has(d.id) && !insByDeal.has(d.id);
      const recv = single && d.payment_receive_date ? new Date(`${String(d.payment_receive_date).slice(0, 10)}T00:00:00`) : null;
      const dt = recv && !isNaN(recv.getTime()) ? recv : new Date(d.created_at);
      const inPeriod = dt >= range.start && dt <= range.end;
      // Instalment deals are also included when one of their instalments was
      // paid inside the selected period, whatever the date the deal was created.
      const paidInPeriod = customDealIds.has(d.id)
        ? customWonInRange(d.id) > 0
        : planPaidInRange(d.id) > 0;
      if (!inPeriod && !paidInPeriod) return false;
      if (applied.stageIds.length && !applied.stageIds.includes(d.stage_id)) return false;
      if (applied.userId !== "all") {
        if (!scope.all && !scope.ids.includes(applied.userId)) return false;
        if (d.assigned_do_id !== applied.userId && d.team_lead_id !== applied.userId) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, applied, scope, range, customDealIds, customPaidTagged, planPaidDated, insByDeal]);

  useEffect(() => {
    if (!data || scope.loading) return;
    onFilteredDealIdsChange?.(filteredDeals.map((deal) => deal.id));
  }, [data, scope.loading, filteredDeals, onFilteredDealIdsChange]);

  const stages = data?.stages ?? [];
  const wonIds = new Set(stages.filter((s: any) => s.is_won).map((s: any) => s.id));
  const lostIds = new Set(stages.filter((s: any) => s.is_lost).map((s: any) => s.id));

  /**
   * Won value of a deal — custom plans report the Tagged Premium of the
   * instalments paid inside the selected period; other instalment deals keep
   * counting their paid amounts, and plain deals their gross premium.
   */
  const wonValue = (d: any) => {
    if (customDealIds.has(d.id)) return customWonInRange(d.id);
    if (planPaidDated.has(d.id) || insByDeal.has(d.id)) return planPaidInRange(d.id);
    return Number(d.gross_premium || 0);
  };

  /**
   * Won Business value of a deal — the existing Tagged Premium: instalment
   * plans report the Tagged Premium of the instalments paid inside the
   * selected period; plain deals their stored Tagged Premium.
   */
  const wonTaggedOf = (d: any) => {
    if (customDealIds.has(d.id)) return customWonInRange(d.id);
    if (planPaidDated.has(d.id) || insByDeal.has(d.id)) return planPaidTaggedInRange(d.id);
    return Number(d.tagged_premium || 0);
  };
  const dueValue = (d: any) => insByDeal.get(d.id)?.due ?? 0;

  const overallTotal = filteredDeals.reduce((a: number, d: any) => a + Number(d.gross_premium || 0), 0);

  const reset = () => {
    const currentYear = now.getFullYear();
    setModeDraft("year");
    setYearDraft(currentYear);
    setYearMonthDraft("all");
    setUserDraft(lockUserId ?? "all");
    setStagesDraft([]);
    setApplied({ mode: "year", year: currentYear, month: -1, quarter: String(Math.floor(now.getMonth() / 3) + 1), userId: lockUserId ?? "all", stageIds: [] });
  };

  const apply = () => {
    setApplied({
      mode: modeDraft,
      year: yearDraft,
      month: modeDraft === "month" ? monthDraft : modeDraft === "year" ? (yearMonthDraft === "all" ? -1 : Number(yearMonthDraft)) : -1,
      quarter: quarterDraft,
      userId: userDraft,
      stageIds: stagesDraft,
    });
  };

  const periodLabel = (() => {
    if (applied.mode === "month") return `${MONTHS[applied.month]?.label} ${applied.year}`;
    if (applied.mode === "quarter") return `${QUARTERS.find((q) => q.value === applied.quarter)?.label} ${applied.year}`;
    return applied.month >= 0 ? `${MONTHS[applied.month].label} ${applied.year}` : `Year ${applied.year}`;
  })();

  const sections: { key: string; label: string; deals: any[] }[] = [
    {
      key: "fresh",
      label: "Fresh",
      deals: filteredDeals.filter((d: any) => d.deal_type === "fresh"),
    },
    {
      key: "renewal",
      label: "Renewal",
      deals: filteredDeals.filter((d: any) => d.deal_type === "renewal"),
    },
    {
      key: "total",
      label: "Total",
      deals: filteredDeals,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 shadow-sm">
        <Select value={modeDraft} onValueChange={(v) => setModeDraft(v as Mode)}>
          <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="month">Month Wise</SelectItem>
            <SelectItem value="quarter">Quarter Wise</SelectItem>
            <SelectItem value="year">Year Wise</SelectItem>
          </SelectContent>
        </Select>

        <Select value={String(yearDraft)} onValueChange={(v) => setYearDraft(Number(v))}>
          <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>

        {modeDraft === "month" && (
          <Select value={String(monthDraft)} onValueChange={(v) => setMonthDraft(Number(v))}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {modeDraft === "quarter" && (
          <Select value={quarterDraft} onValueChange={setQuarterDraft}>
            <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {QUARTERS.map((q) => <SelectItem key={q.value} value={q.value}>{q.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {modeDraft === "year" && (
          <Select value={yearMonthDraft} onValueChange={setYearMonthDraft}>
            <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All 12 months</SelectItem>
              {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label} {yearDraft}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {!lockUserId && (scope.all || scope.ids.length > 1) && (
          <Select value={userDraft} onValueChange={setUserDraft}>
            <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All users</SelectItem>
              {visibleProfiles.map((p: any) => (
                <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <StageMultiSelect stages={data?.stages ?? []} value={stagesDraft} onChange={setStagesDraft} />
        <Button onClick={apply}>Apply</Button>
        <Button variant="ghost" onClick={reset}>Reset</Button>
        <span className="ml-auto text-xs font-medium text-muted-foreground">{periodLabel}</span>
      </div>

      {/* Sections */}
      <div className="space-y-3">
        {title && <div className="text-sm font-semibold">{title}</div>}
        {sections.map((sec) => {
          const activeIds = new Set(stages.filter((s: any) => stageCategory(s) === "active").map((s: any) => s.id));
          const inProgress = sec.deals.filter((d: any) => d.stage_id && activeIds.has(d.stage_id) && !wonIds.has(d.stage_id) && !lostIds.has(d.stage_id));
          const inProgressTotal = inProgress.reduce((a: number, d: any) => a + Number(d.gross_premium || 0), 0);
          return (
            <div key={sec.key} className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <Circle className={`h-2 w-2 fill-current ${sec.key === "fresh" ? "text-primary" : sec.key === "renewal" ? "text-brand-orange" : "text-success"}`} />
                <span className="text-sm font-semibold">{sec.label}</span>
                <span className="text-xs text-muted-foreground">{fmtPKR(inProgressTotal)} in progress · {inProgress.length} deals</span>
                {sec.key === "total" && <span className="ml-auto text-xs font-medium text-muted-foreground">{fmtPKR(overallTotal)} · {filteredDeals.length} total deals</span>}
              </div>
              <div className="overflow-x-auto">
                <div className="flex min-w-max">
                {stages.filter((s: any) => !applied.stageIds.length || applied.stageIds.includes(s.id)).map((s: any) => {
                  const list = sec.deals.filter((d: any) => d.stage_id === s.id);
                  const total = list.reduce((a: number, d: any) => a + (s.is_won ? wonTaggedOf(d) : Number(d.gross_premium || 0)), 0);
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setDrill({ title: `${sec.label} · ${s.name}`, subtitle: `${periodLabel} · ${fmtPKR(total)}`, deals: list })}
                      className={`min-w-[130px] flex-1 cursor-pointer border-r px-3 py-2 text-left transition-colors last:border-r-0 hover:bg-muted/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${s.is_won ? "bg-success/10" : s.is_lost ? "bg-destructive/5" : ""}`}
                    >
                      <div className="text-xs text-muted-foreground">{s.name}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground/80">{CATEGORY_LABEL[stageCategory(s)]}</div>
                      <div className={`mt-1 text-base font-semibold tabular-nums ${s.is_won ? "text-success" : s.is_lost ? "text-destructive" : ""}`}>{fmtPKR(total)}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{list.length} deals</div>
                    </button>
                  );
                })}
                {(() => {
                  const list = sec.deals.filter((d: any) => dueValue(d) > 0);
                  const outstanding = list.reduce((a: number, d: any) => a + dueValue(d), 0);
                  return (
                    <button
                      type="button"
                      onClick={() => setDrill({ title: `${sec.label} · Outstanding Premium`, subtitle: `${periodLabel} · ${fmtPKR(outstanding)}`, deals: list })}
                      className="min-w-[150px] flex-1 cursor-pointer border-l bg-warning/5 px-3 py-2 text-left transition-colors hover:bg-muted/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="text-xs text-muted-foreground">Outstanding Premium</div>
                      <div className="mt-2 text-base font-semibold tabular-nums text-brand-orange">{fmtPKR(outstanding)}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{list.length} {list.length === 1 ? "deal" : "deals"} with due instalments</div>
                    </button>
                  );
                })()}
                </div>
              </div>
              <div className="mt-3 text-xs text-muted-foreground">{sec.key === "fresh" ? "New business currently moving through the pipeline" : sec.key === "renewal" ? "Renewal business currently moving through the pipeline" : "Combined fresh and renewal business"}</div>
            </div>
          );
        })}
        {stages.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-8">No pipeline stages configured.</div>
        )}
      </div>

      <Dialog open={!!drill} onOpenChange={(o) => !o && setDrill(null)}>
        <DialogContent className="max-w-[95vw] sm:max-w-[1200px]">
          <DialogHeader>
            <DialogTitle>{drill?.title}</DialogTitle>
            <DialogDescription>{drill?.subtitle} · {drill?.deals.length ?? 0} deals</DialogDescription>
          </DialogHeader>
          <div className="max-h-[65vh] overflow-auto rounded-md border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted/60">
                <tr className="text-left">
                  {["Deal", "Client", "Type", "Assigned", "Team Lead", "Insurer", "Product", "Stage", "Gross", "Net", "Tagged", "Paid", "Outstanding", "Deal Date", "Policy Date", "Payment Date"].map((h) => (
                    <th key={h} className="whitespace-nowrap px-2 py-2 font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(drill?.deals ?? []).map((d: any) => (
                  <tr key={d.id} className="border-t">
                    <td className="whitespace-nowrap px-2 py-1.5"><Link to="/deals/$id" params={{ id: d.id }} className="font-medium text-primary hover:underline">{d.deal_number || "Open deal"}</Link></td>
                    <td className="whitespace-nowrap px-2 py-1.5">{clientOf.get(d.client_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 capitalize">{d.deal_type ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{nameOf.get(d.assigned_do_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{nameOf.get(d.team_lead_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{companyOf.get(d.insurance_company_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{typeOf.get(d.insurance_type_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{stageNameOf.get(d.stage_id) ?? "—"}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{fmtPKR(d.gross_premium)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{fmtPKR(d.net_premium)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{fmtPKR(customDealIds.has(d.id) ? customWonInRange(d.id) : d.tagged_premium)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{fmtPKR(wonValue(d))}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums text-brand-orange">{fmtPKR(dueValue(d))}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{fmtDate(d.created_at)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{fmtDate(d.policy_start_date)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{fmtDate(d.payment_receive_date)}</td>
                  </tr>
                ))}
                {(drill?.deals.length ?? 0) === 0 && (
                  <tr><td colSpan={16} className="px-2 py-6 text-center text-muted-foreground">No deals in this metric for the selected filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setDrill(null)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
