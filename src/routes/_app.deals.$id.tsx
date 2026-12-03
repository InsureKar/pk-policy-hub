import { MoneyInput } from "@/components/MoneyInput";
import { RelatedTickets } from "@/components/RelatedTickets";
import { DealTasks } from "@/components/DealTasks";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aggregateDealFinancials, calculateDealFinancials } from "@/lib/calc";
import { fmtPKR, fmtPct, fmtDate } from "@/lib/format";
import { DateField } from "@/components/DateField";
import { DealInstalments } from "@/components/DealInstalments";
import { DealCustomInstalments } from "@/components/DealCustomInstalments";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Maximize2, Pencil } from "lucide-react";
import { useSaveGuard } from "@/lib/use-save-guard";
import { cn } from "@/lib/utils";
import B2BTakerField from "@/components/B2BTakerField";
import { openStorageDoc } from "@/lib/openStorageDoc";
import { downloadAllDocs } from "@/lib/downloadAllDocs";
import { DealRecordEditor, DealRecordDelete } from "@/components/DealRecordEditor";
import { WonDetailsDialog } from "@/components/WonDetailsDialog";
import { LostReasonDialog, LOST_WITH_REASON } from "@/components/LostReasonDialog";
import { DealStageRemarks } from "@/components/DealStageRemarks";
import { TravelPostingStatus } from "@/components/TravelPostingStatus";

export const Route = createFileRoute("/_app/deals/$id")({
  component: DealDetail,
  head: () => ({ meta: [
    { title: "Deal Details & Corrections | Insurekar CRM" },
    { name: "description", content: "Review and correct authorized insurance deal records in Insurekar CRM." },
    { property: "og:title", content: "Deal Details & Corrections | Insurekar CRM" },
    { property: "og:description", content: "Review authorized insurance deals, instalments, documents and linked records." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

const PAYMENT_SCHEDULES = ["Annual", "Half-Yearly", "Quarterly", "Monthly"] as const;
const PAYMENT_MODES = ["IBFT", "Cheque", "Cash", "Pay Order", "Online Payment"] as const;

function DealDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { hasRole, can } = useAuth();
  const paymentGuard = useSaveGuard();
  // Premium & Income calculations are restricted to Admin and Management.
  const canSeeFinancials = hasRole(["admin", "management"]);
  const canManageDeal = canSeeFinancials;
  // Custom instalments can also be updated (marked paid, collection details) by
  // any user with edit rights on deals, not just Admin/Management.
  const canEditInstalments = canManageDeal || can("deals", "edit");

  const deleteDeal = async () => {
    if (!window.confirm("Delete this deal permanently? This cannot be undone.")) return;
    const { error } = await supabase.from("deals").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deal deleted");
    window.location.href = "/deals";
  };


  const { data } = useQuery({
    queryKey: ["deal", id],
    queryFn: async () => {
      const [deal, stages, companies, types, sources, profiles, teams, clients, settings, documents, installments] = await Promise.all([
        supabase.from("deals").select("*").eq("id", id).maybeSingle(),
        supabase.from("deal_stages").select("*").order("sort_order"),
        supabase.from("insurance_companies").select("id, name"),
        supabase.from("insurance_types").select("id, name"),
        supabase.from("lead_sources").select("id, name"),
        supabase.from("profiles").select("id, full_name, team_id"),
        supabase.from("teams").select("id, name, lead_id"),
        supabase.from("clients").select("id, company_name, full_name, client_type, city"),
        supabase.from("app_settings").select("value").eq("key","tagged_premium_base_percentage").maybeSingle(),
        supabase.from("deal_documents").select("id, file_name, doc_type, storage_path, created_at").eq("deal_id", id).order("created_at", { ascending: false }),
        supabase.from("deal_installments").select("gross_premium, net_premium, commission_percentage, marketing_budget, loading, b2b_commission, payment_status").eq("deal_id", id).order("installment_number"),
      ]);
      return { deal: deal.data, stages: stages.data ?? [], companies: companies.data ?? [], types: types.data ?? [],
        sources: sources.data ?? [], profiles: profiles.data ?? [], teams: teams.data ?? [], clients: clients.data ?? [],
        documents: documents.data ?? [],
        installments: installments.data ?? [],
        basePct: Number(settings.data?.value ?? 13) };
    },
  });

  const [stageId, setStageId] = useState<string>("");
  const [wonStageId, setWonStageId] = useState<string | null>(null);
  useEffect(() => { if (data?.deal?.stage_id) setStageId(data.deal.stage_id); }, [data?.deal?.stage_id]);

  const customRates = useMemo(() => {
    if (!data?.deal || !/^(custom|quarter|bi-annual|bi annual|half)/.test(String(data.deal.payment_schedule ?? "").toLowerCase())) return [];
    return [...new Set(data.installments.filter((row: any) => String(row.payment_status ?? "").toLowerCase() === "paid").map((row: any) => Number(row.commission_percentage ?? 0)).filter((rate) => rate > 0))];
  }, [data]);
  const calc = useMemo(() => {
    if (!data?.deal) return null;
    const basePercentage = (data.deal as any).base_percentage ?? data.basePct;
    if (/^(custom|quarter|bi-annual|bi annual|half)/.test(String(data.deal.payment_schedule ?? "").toLowerCase()) && data.installments.length) {
      const paidRows = data.installments.filter((row: any) => String(row.payment_status ?? "").toLowerCase() === "paid");
      const inputs = paidRows.map((row: any) => {
        const gross = Number(row.gross_premium ?? 0);
        return {
          gross_premium: gross,
          net_premium: row.net_premium,
          commission_percentage: row.commission_percentage,
          marketing_budget_percentage: gross > 0 ? (Number(row.marketing_budget ?? 0) / gross) * 100 : 0,
          loading: row.loading,
          b2b_commission: row.b2b_commission,
          base_percentage: basePercentage,
        };
      });
      const aggregate = aggregateDealFinancials(inputs, basePercentage);
      return {
        ...aggregate,
        commission_percentage: customRates[0] ?? 0,
        marketing_budget_percentage: aggregate.gross_premium > 0
          ? (aggregate.marketing_before_tax / aggregate.gross_premium) * 100
          : 0,
        loading: inputs.reduce((sum, row) => sum + Number(row.loading ?? 0), 0),
        b2b_commission: inputs.reduce((sum, row) => sum + Number(row.b2b_commission ?? 0), 0),
      };
    }
    return calculateDealFinancials({
      gross_premium: data.deal.gross_premium,
      net_premium: data.deal.net_premium,
      commission_percentage: data.deal.commission_percentage,
      marketing_budget_percentage: data.deal.marketing_budget_percentage,
      loading: data.deal.loading,
      b2b_commission: data.deal.b2b_commission,
      base_percentage: basePercentage,
    });
  }, [customRates, data]);

  // Payment form state
  const [pay, setPay] = useState({
    insurance_company_id: "",
    payment_receive_date: "",
    payment_schedule: "",
    payment_mode: "",
    transaction_reference: "",
    received_by: "",
    payment_remarks: "",
  });
  useEffect(() => {
    if (!data?.deal) return;
    setPay({
      insurance_company_id: data.deal.insurance_company_id ?? "",
      payment_receive_date: data.deal.payment_receive_date ?? "",
      payment_schedule: data.deal.payment_schedule ?? "",
      payment_mode: data.deal.payment_mode ?? "",
      transaction_reference: data.deal.transaction_reference ?? "",
      received_by: data.deal.received_by ?? "",
      payment_remarks: data.deal.payment_remarks ?? "",
    });
  }, [data?.deal]);

  if (!data?.deal) return <div className="p-6 text-muted-foreground">Loading…</div>;
  const d = data.deal;
  const company = data.companies.find(c=>c.id===d.insurance_company_id)?.name;
  const type = data.types.find(t=>t.id===d.insurance_type_id)?.name;
  const source = data.sources.find(s=>s.id===d.source_id)?.name;
  const stage = data.stages.find(s=>s.id===d.stage_id);
  const isWon = !!stage?.is_won;
  const doName = data.profiles.find(p=>p.id===d.assigned_do_id)?.full_name;
  const team = data.teams.find(t=>t.id===d.team_id)?.name;
  const c = data.clients.find(x=>x.id===d.client_id);
  const clientName = c ? (c.client_type === "individual" ? (c.full_name || c.company_name) : c.company_name) : null;

  const [lostStageId, setLostStageId] = useState<string | null>(null);
  const updateStage = async (newStage: string) => {
    if (newStage === d.stage_id) return;
    if (data.stages.find(s=>s.id===newStage)?.is_won) { setWonStageId(newStage); return; }
    if (data.stages.find(s=>s.id===newStage)?.name === LOST_WITH_REASON) { setLostStageId(newStage); return; }
    setStageId(newStage);
    const { error } = await supabase.from("deals").update({ stage_id: newStage }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Stage updated"); qc.invalidateQueries({ queryKey: ["deal", id] }); }
  };

  const savePayment = async (afterSave?: () => Promise<void>) => {
    if (!paymentGuard.begin()) return;
    try {
    // Mandatory validation
    if (!pay.insurance_company_id) return toast.error("Insurance company is required");
    if (!pay.payment_receive_date) return toast.error("Payment receive date is required");
    if (!pay.payment_schedule) return toast.error("Payment schedule is required");
    if (!pay.payment_mode) return toast.error("Payment mode is required");
    if (!pay.transaction_reference.trim()) return toast.error("Transaction reference is required");
    if (!pay.received_by) return toast.error("Received by is required");

    const { error } = await supabase.from("deals").update({
      insurance_company_id: pay.insurance_company_id,
      payment_receive_date: pay.payment_receive_date,
      payment_schedule: pay.payment_schedule,
      payment_mode: pay.payment_mode,
      transaction_reference: pay.transaction_reference.trim(),
      received_by: pay.received_by,
      payment_remarks: pay.payment_remarks.trim() || null,
    }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Payment information saved");
    qc.invalidateQueries({ queryKey: ["deal", id] });
    await afterSave?.();
    } catch (error) { toast.error((error as { message?: string })?.message ?? "Could not save payment information. Please retry."); }
    finally { paymentGuard.end(); }
  };

  const isTravelDeal = (type ?? "").toLowerCase() === "travel";

  return (
    <div className={cn("p-6 mx-auto", isTravelDeal ? "max-w-none w-full" : "max-w-[1400px]")}>
      <Link to="/deals" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2"><ArrowLeft className="w-4 h-4"/>Back to deals</Link>
      <PageHeader title={d.deal_number} subtitle={`${clientName ?? "—"} · Created ${fmtDate(d.created_at)}`}
        actions={
          <div className="flex items-center gap-2">
            <Label className="text-xs">Stage:</Label>
            <Select value={stageId} onValueChange={updateStage}>
              <SelectTrigger className="w-[200px]"><SelectValue/></SelectTrigger>
              <SelectContent>{data.stages.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
            <WonDetailsDialog dealId={wonStageId ? id : null} wonStageId={wonStageId}
              onClose={() => setWonStageId(null)}
              onSaved={() => { setStageId(wonStageId!); setWonStageId(null); qc.invalidateQueries({ queryKey: ["deal", id] }); }} />
            <LostReasonDialog dealId={lostStageId ? id : null} stageId={lostStageId}
              onClose={() => setLostStageId(null)}
              onSaved={() => { setStageId(lostStageId!); setLostStageId(null); qc.invalidateQueries({ queryKey: ["deal", id] }); qc.invalidateQueries({ queryKey: ["deal-stage-remarks", id] }); }} />
            {canManageDeal && (
              <>
                <DealRecordEditor table="deals" title="Deal" record={d} onSaved={() => qc.invalidateQueries()} />
                <Button variant="destructive" size="sm" onClick={deleteDeal}>Delete Deal</Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className={canSeeFinancials ? "lg:col-span-2" : "lg:col-span-3"}>
          <CardHeader><CardTitle className="text-base">Deal Information</CardTitle></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <KV k="Cover Note #" v={d.cover_note_number || "—"} />
            <KV k="Policy #" v={d.policy_number || "—"} />
            <KV k="Deal Type" v={<Badge variant="outline">{(d as any).deal_type === "renewal" ? "Renewal" : "Fresh"}</Badge>} />
            <KV k="Insurance Company" v={company || "—"} />
            <KV k="Product" v={type || "—"} />
            <KV k="Source" v={source || "—"} />
            <KV k="City" v={d.city || c?.city || "—"} />
            {d.lost_reason && <KV k="Lost Reason" v={d.lost_reason} />}
            <KV k="Stage" v={stage ? <Badge variant={stage.is_won?"default":stage.is_lost?"destructive":"secondary"}>{stage.name}</Badge> : "—"} />
            {canSeeFinancials && <KV k="Assigned DO" v={doName || "—"} />}
            {canSeeFinancials && <KV k="Team" v={team || "—"} />}
            <KV k="Policy Start" v={fmtDate(d.policy_start_date)} />
            <KV k="Policy End" v={fmtDate(d.policy_end_date)} />
            <KV k="Gross Premium" v={fmtPKR(Number(d.gross_premium))} />
          </CardContent>
        </Card>

        {!canSeeFinancials && calc && (
          <Card>
            <CardHeader><CardTitle className="text-base">Tagged Premium</CardTitle></CardHeader>
            <CardContent className="text-sm">
              <KV k="Tagged Premium (auto)" v={<span className="font-semibold">{fmtPKR(calc.tagged_premium)}</span>} />
            </CardContent>
          </Card>
        )}

        {canSeeFinancials && (
          <Card>
            <CardHeader><CardTitle className="text-base">Premium & Income</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {calc && <>
                <KV k="Gross Premium" v={fmtPKR(calc.gross_premium)} />
                <KV k="Net Premium" v={fmtPKR(calc.net_premium)} />
                <KV k="Tagged Premium (auto)" v={<span className="font-semibold">{fmtPKR(calc.tagged_premium)}</span>} />
                <KV k="Commission %" v={customRates.length > 1 ? customRates.map(fmtPct).join(" / ") : fmtPct(calc.commission_percentage)} />
                <KV k="Marketing %" v={fmtPct(calc.marketing_budget_percentage)} />
                <KV k="Loading" v={fmtPKR(calc.loading)} />
                <KV k="B2B Commission" v={fmtPKR(calc.b2b_commission)} />
                <KV k="Name of B2B Commission Taker" v={(d as any).b2b_taker_name || "—"} />
                <hr/>
                <KV k="Commission Before Tax" v={fmtPKR(calc.commission_before_tax)} />
                <KV k="Commission Tax (17%)" v={fmtPKR(calc.commission_tax)} />
                <KV k="Commission After Tax" v={fmtPKR(calc.commission_after_tax)} />
                <KV k="Marketing Before Tax" v={fmtPKR(calc.marketing_before_tax)} />
                <KV k="Marketing Tax (9%)" v={fmtPKR(calc.marketing_tax)} />
                <KV k="Marketing After Tax" v={fmtPKR(calc.marketing_after_tax)} />
                <KV k="Total Income" v={<span className="font-semibold">{fmtPKR(calc.total_income)}</span>} />
                <KV k="Income %" v={fmtPct(calc.income_percentage)} />
                <KV k={`Tagged Premium % (base ${calc.base_percentage}%)`} v={fmtPct(calc.tagged_premium_percentage)} />
                <KV k="Tagged Premium" v={<span className="font-semibold">{fmtPKR(calc.tagged_premium)}</span>} />
              </>}
            </CardContent>
          </Card>
        )}
      </div>

      {isWon && (
        <Card className="mt-4 border-primary/40">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Payment Information
              <Badge variant="default">Required — Deal Won</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Insurance Company *">
              <Select value={pay.insurance_company_id} onValueChange={(v)=>setPay(p=>({...p, insurance_company_id: v}))}>
                <SelectTrigger><SelectValue placeholder="Select company"/></SelectTrigger>
                <SelectContent>{data.companies.map(c=><SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Payment Receive Date *">
              <DateField value={pay.payment_receive_date} onChange={(v)=>setPay(p=>({...p, payment_receive_date: v}))} placeholder="Receive date"/>
            </Field>
            <Field label="Payment Schedule *">
              <Select value={pay.payment_schedule} onValueChange={(v)=>setPay(p=>({...p, payment_schedule: v}))}>
                <SelectTrigger><SelectValue placeholder="Schedule"/></SelectTrigger>
                <SelectContent>{PAYMENT_SCHEDULES.map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Payment Mode *">
              <Select value={pay.payment_mode} onValueChange={(v)=>setPay(p=>({...p, payment_mode: v}))}>
                <SelectTrigger><SelectValue placeholder="Mode"/></SelectTrigger>
                <SelectContent>{PAYMENT_MODES.map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Transaction Reference *">
              <Input value={pay.transaction_reference} onChange={(e)=>setPay(p=>({...p, transaction_reference: e.target.value}))}/>
            </Field>
            <Field label="Received By *">
              <Select value={pay.received_by} onValueChange={(v)=>setPay(p=>({...p, received_by: v}))}>
                <SelectTrigger><SelectValue placeholder="Team member"/></SelectTrigger>
                <SelectContent>{data.profiles.map(p=><SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Remarks">
                <Textarea rows={2} value={pay.payment_remarks} onChange={(e)=>setPay(p=>({...p, payment_remarks: e.target.value}))}/>
              </Field>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <Button disabled={paymentGuard.saving} aria-busy={paymentGuard.saving} onClick={() => savePayment()}>{paymentGuard.saving && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />}{paymentGuard.saving ? "Saving Deal…" : "Save Payment Info"}</Button>
              <Button variant="secondary" disabled={paymentGuard.saving} onClick={() => savePayment(async () => {
                if (!c) return;
                const recipient = (c as any).email || prompt("Recipient email:");
                if (!recipient) return;
                const subject = `Payment received — ${d.deal_number}`;
                const body = `Dear ${clientName ?? "Client"},\n\nWe confirm receipt of your payment on ${pay.payment_receive_date} via ${pay.payment_mode}. Reference: ${pay.transaction_reference}.\n\nThank you.`;
                const { error } = await supabase.from("email_history").insert({
                  deal_id: id, client_id: d.client_id, recipient, subject, body, status: "logged",
                  sent_by: (await supabase.auth.getUser()).data.user?.id,
                });
                if (error) toast.error("Email log failed: " + error.message);
                else toast.success("Payment saved & email logged. Configure email sending in Settings > Emails to deliver.");
              })}>Save & Send Email</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/^(custom|quarter|bi-annual|bi annual|half)/.test(String(d.payment_schedule ?? "").toLowerCase()) ? (
        <DealCustomInstalments
          schedule={d.payment_schedule}
          dealId={id}
          basePercentage={Number((d as any).base_percentage ?? 0) || undefined}
          canEdit={canEditInstalments}
        />
      ) : (
        <DealInstalments
          dealId={id}
          schedule={d.payment_schedule}
          startDate={d.policy_start_date}
          netPremium={Number(d.net_premium ?? 0)}
          underwrittenPremium={(d as any).underwritten_premium ?? 0}
          canEdit={canEditInstalments}
        />
      )}

      <DealInvoicesAndTravel dealId={id} stage={stage} isTravel={(type ?? "").toLowerCase() === "travel"} />
      {(d as any).policy_type === "bulk" && (type ?? "").toLowerCase() !== "travel" && <BulkPoliciesSection dealId={id} />}

      <StageHistory dealId={id} stages={data.stages} profiles={data.profiles} />

      <div className="mt-4">
        <DealStageRemarks dealId={id} currentStageId={d.stage_id} stages={data.stages} profiles={data.profiles} />
        <DealTasks dealId={id} clientId={d.client_id} />
      </div>

      <div className="mt-4">
        <RelatedTickets dealId={id} clientId={d.client_id ?? undefined} policyNumber={d.policy_number} />
      </div>


      {d.notes && <Card className="mt-4"><CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader><CardContent className="text-sm whitespace-pre-wrap">{d.notes}</CardContent></Card>}

      {((data.documents?.length ?? 0) > 0 || canManageDeal) && (
        <Card className="mt-4">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Documents &amp; Receipts</CardTitle>
            <div className="flex flex-wrap gap-2">
              <DownloadAllButton docs={data.documents} zipName={`deal-${d.deal_number ?? id.slice(0, 8)}-documents.zip`} />
              <DealRecordEditor table="deal_documents" title="Document or Receipt" defaults={{ deal_id: id }} onSaved={() => qc.invalidateQueries()} />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {data.documents.map((doc: any) => (
              <div key={doc.id} className="flex items-center justify-between gap-3 rounded border px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate">{doc.file_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {(doc.doc_type ?? "document").replace(/_/g, " ")} · {fmtDate(doc.created_at)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => openStorageDoc(doc.storage_path)}>View</Button>
                  <DealRecordEditor table="deal_documents" title="Document or Receipt" record={doc} defaults={{ deal_id: id }} onSaved={() => qc.invalidateQueries()} />
                  <DealRecordDelete table="deal_documents" title="Document or Receipt" record={doc} onSaved={() => qc.invalidateQueries()} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Admin & Management can edit any deal's core fields. */
function EditDealDialog({ deal, lists, onSaved }: { deal: any; lists: any; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const saveGuard = useSaveGuard();
  const [f, setF] = useState<any>({});
  useEffect(() => { if (open) setF({ ...deal }); }, [open, deal]);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const setNum = (k: string, v: string) => set(k, Number(v) || 0);
  const clientLabel = (c: any) => (c.client_type === "individual" ? (c.full_name || c.company_name) : c.company_name) || "—";
  // Assignment scope: Admin/Management anyone; Team Leads their team; DOs cannot reassign.
  const { user: me, hasRole: hasRoleA } = useAuth();
  const isMgr = hasRoleA(["admin", "management"]);
  const isTL = !isMgr && hasRoleA(["team_lead"]);
  const ledTeams = new Set<string>((lists.teams ?? []).filter((t: any) => t.lead_id === me?.id).map((t: any) => t.id));
  const assigneeOptions = isMgr ? lists.profiles : (lists.profiles ?? []).filter((p: any) =>
    p.id === deal.assigned_do_id || (isTL && (p.id === me?.id || (p.team_id && ledTeams.has(p.team_id)))));

  const save = async () => {
    if (!saveGuard.begin()) return;
    try {
    const { error } = await supabase.from("deals").update({
      client_id: f.client_id || null,
      insurance_company_id: f.insurance_company_id || null,
      insurance_type_id: f.insurance_type_id || null,
      source_id: f.source_id || null,
      assigned_do_id: f.assigned_do_id || deal.assigned_do_id || null,
      city: (f.city ?? "").trim() || null,
      team_id: f.team_id || null,
      team_lead_id: f.team_lead_id || null,
      deal_type: f.deal_type,
      cover_note_number: f.cover_note_number || null,
      policy_number: f.policy_number || null,
      policy_start_date: f.policy_start_date || null,
      policy_end_date: f.policy_end_date || null,
      gross_premium: Number(f.gross_premium) || 0,
      net_premium: Number(f.net_premium) || 0,
      commission_percentage: Number(f.commission_percentage) || 0,
      marketing_budget_percentage: Number(f.marketing_budget_percentage) || 0,
      loading: Number(f.loading) || 0,
      b2b_commission: Number(f.b2b_commission) || 0,
      b2b_taker_name: (f.b2b_taker_name ?? "").trim() || null,
      notes: f.notes ?? null,
    }).eq("id", deal.id);
    if (error) return toast.error(error.message);
    toast.success("Deal updated");
    setOpen(false);
    onSaved();
    } catch (error) { toast.error((error as { message?: string })?.message ?? "Could not save the deal. Please retry."); }
    finally { saveGuard.end(); }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Pencil className="w-4 h-4 mr-1"/>Edit Deal</Button>
      <Dialog open={open} onOpenChange={(v) => !saveGuard.saving && setOpen(v)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Deal — {deal.deal_number}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
            <Field label="Client">
              <Select value={f.client_id ?? ""} onValueChange={(v) => set("client_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select client"/></SelectTrigger>
                <SelectContent>{lists.clients.map((c: any) => <SelectItem key={c.id} value={c.id}>{clientLabel(c)}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Deal Type">
              <Select value={f.deal_type ?? "fresh"} onValueChange={(v) => set("deal_type", v)}>
                <SelectTrigger><SelectValue/></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fresh">Fresh</SelectItem>
                  <SelectItem value="renewal">Renewal</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Insurance Company">
              <Select value={f.insurance_company_id ?? ""} onValueChange={(v) => set("insurance_company_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select company"/></SelectTrigger>
                <SelectContent>{lists.companies.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Product">
              <Select value={f.insurance_type_id ?? ""} onValueChange={(v) => set("insurance_type_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select product"/></SelectTrigger>
                <SelectContent>{lists.types.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="City"><Input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Field>
            <Field label="Source">
              <Select value={f.source_id ?? ""} onValueChange={(v) => set("source_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select source"/></SelectTrigger>
                <SelectContent>{lists.sources.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Assigned DO">
              <Select value={f.assigned_do_id ?? ""} onValueChange={(v) => set("assigned_do_id", v)} disabled={!isMgr && !isTL}>
                <SelectTrigger><SelectValue placeholder="Select DO"/></SelectTrigger>
                <SelectContent>{assigneeOptions.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Team">
              <Select value={f.team_id ?? ""} onValueChange={(v) => set("team_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select team"/></SelectTrigger>
                <SelectContent>{lists.teams.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Team Lead">
              <Select value={f.team_lead_id ?? ""} onValueChange={(v) => set("team_lead_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select team lead"/></SelectTrigger>
                <SelectContent>{lists.profiles.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Cover Note Number"><Input value={f.cover_note_number ?? ""} onChange={(e) => set("cover_note_number", e.target.value)}/></Field>
            <Field label="Policy Number"><Input value={f.policy_number ?? ""} onChange={(e) => set("policy_number", e.target.value)}/></Field>
            <Field label="Policy Start"><DateField value={f.policy_start_date ?? ""} onChange={(v) => set("policy_start_date", v)} placeholder="Start date"/></Field>
            <Field label="Policy End"><DateField value={f.policy_end_date ?? ""} onChange={(v) => set("policy_end_date", v)} placeholder="End date"/></Field>
            <Field label="Gross Premium (PKR)"><MoneyInput value={f.gross_premium} onChange={(_, raw) => setNum("gross_premium", raw)}/></Field>
            <Field label="Net Premium (PKR)"><MoneyInput value={f.net_premium} onChange={(_, raw) => setNum("net_premium", raw)}/></Field>
            <Field label="Commission %"><Input type="number" step="0.001" value={Number(f.commission_percentage) || ""} onChange={(e) => setNum("commission_percentage", e.target.value)}/></Field>
            <Field label="Marketing Budget %"><Input type="number" step="0.001" value={Number(f.marketing_budget_percentage) || ""} onChange={(e) => setNum("marketing_budget_percentage", e.target.value)}/></Field>
            <Field label="Loading (PKR)"><MoneyInput value={f.loading} onChange={(_, raw) => setNum("loading", raw)}/></Field>
            <Field label="B2B Commission (PKR)"><MoneyInput value={f.b2b_commission} onChange={(_, raw) => setNum("b2b_commission", raw)}/></Field>
            <Field label="Name of B2B Commission Taker"><B2BTakerField value={(f.b2b_taker_name as string) ?? ""} onChange={(v) => set("b2b_taker_name", v)}/></Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Notes"><Textarea rows={3} value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)}/></Field>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={saveGuard.saving} onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saveGuard.saving} aria-busy={saveGuard.saving} onClick={save}>{saveGuard.saving && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />}{saveGuard.saving ? "Saving Deal…" : "Save Changes"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Deal stage change log — visible to Admin & Management only. */
function StageHistory({ dealId, stages, profiles }: { dealId: string; stages: any[]; profiles: any[] }) {
  const { hasRole } = useAuth();
  const allowed = hasRole(["admin", "management"]);
  const { data: history } = useQuery({
    enabled: allowed,
    queryKey: ["deal-stage-history", dealId],
    queryFn: async () =>
      (await (supabase as any).from("deal_stage_history").select("*").eq("deal_id", dealId).order("created_at", { ascending: false })).data ?? [],
  });
  if (!allowed) return null;
  const stageName = (sid: string | null) => stages.find((s) => s.id === sid)?.name ?? "—";
  const personName = (pid: string | null) => profiles.find((p) => p.id === pid)?.full_name ?? "System";
  return (
    <Card className="mt-4">
      <CardHeader><CardTitle className="text-base">Stage History <Badge variant="secondary">Admin & Management</Badge></CardTitle></CardHeader>
      <CardContent className="text-sm">
        {(history ?? []).length === 0 && <div className="text-muted-foreground">No stage changes recorded yet.</div>}
        <ul className="space-y-2">
          {(history ?? []).map((h: any) => (
            <li key={h.id} className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-2 last:border-0">
              <span className="text-muted-foreground">{new Date(h.created_at).toLocaleString()}</span>
              <span className="font-medium">{h.from_stage_id ? `${stageName(h.from_stage_id)} → ` : ""}{stageName(h.to_stage_id)}</span>
              <span className="text-muted-foreground">by {personName(h.changed_by)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function DealInvoicesAndTravel({ dealId, stage, isTravel }: { dealId: string; stage: any; isTravel: boolean }) {
  const qc = useQueryClient();
  const { data: invoices } = useQuery({
    queryKey: ["deal-invoices", dealId],
    queryFn: async () => (await supabase.from("invoices").select("*").eq("deal_id", dealId).order("created_at", { ascending: false })).data ?? [],
  });
  const { data: posting } = useQuery({
    enabled: isTravel,
    queryKey: ["travel-posting", dealId],
    queryFn: async () => {
      const p = await supabase.from("travel_postings").select("*").eq("deal_id", dealId).maybeSingle();
      if (!p.data) return { header: null, rows: [] as any[], transfers: [] as any[] };
      const [rows, trans] = await Promise.all([
        supabase.from("travel_posting_rows").select("*").eq("posting_id", p.data.id).order("sr_no"),
        supabase.from("travel_posting_transfers").select("*").eq("posting_id", p.data.id).order("sr_no"),
      ]);
      return { header: p.data, rows: rows.data ?? [], transfers: trans.data ?? [] };
    },
  });

  const isInvoiceStage = stage?.name === "Invoice Issued";

  return (
    <>
      {(isInvoiceStage || (invoices?.length ?? 0) > 0) && (
        <Card className="mt-4">
          <CardHeader><CardTitle className="text-base">Invoices</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {isInvoiceStage && (invoices?.length ?? 0) === 0 && (
              <p className="text-muted-foreground">Draft invoice will appear here after stage change is persisted. If missing, click Generate.</p>
            )}
            {isInvoiceStage && (
              <Button size="sm" variant="outline" onClick={async () => {
                const { data: d } = await supabase.from("deals").select("*").eq("id", dealId).maybeSingle();
                if (!d) return;
                const invNum = `INV-M-${Date.now().toString().slice(-8)}`;
                const { error } = await supabase.from("invoices").insert({
                  invoice_number: invNum, deal_id: dealId, client_id: d.client_id,
                  issue_date: new Date().toISOString().slice(0,10),
                  due_date: d.policy_start_date ?? new Date().toISOString().slice(0,10),
                  total_amount: d.gross_premium, status: "pending_approval", invoice_kind: "manual",
                });
                if (error) toast.error(error.message);
                else { toast.success("Invoice generated (Pending Approval)"); qc.invalidateQueries({ queryKey: ["deal-invoices", dealId] }); }
              }}>Generate Invoice</Button>
            )}
            {(invoices ?? []).map(inv => (
              <div key={inv.id} className="flex items-center justify-between border-t pt-2">
                <div className="font-mono text-xs">{inv.invoice_number}</div>
                <div className="tabular-nums">{fmtPKR(Number(inv.total_amount))}</div>
                <Badge variant="outline">{(inv.status as string).replace("_", " ")}</Badge>
                <span className="text-xs text-muted-foreground">{fmtDate(inv.created_at)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {isTravel && <TravelPostingSection dealId={dealId} posting={posting ?? null}/>}
    </>
  );
}

function BulkPoliciesSection({ dealId }: { dealId: string }) {
  const qc = useQueryClient();
  const key = ["deal-bulk-policies", dealId];
  const { data: rows = [] } = useQuery({
    queryKey: key,
    queryFn: async () => (await supabase.from("deal_policies").select("*").eq("deal_id", dealId).order("row_number")).data ?? [],
  });
  const empty = { cover_note_number: "", policy_number: "", gross_premium: 0, net_premium: 0, remarks: "" };
  const [draft, setDraft] = useState<typeof empty>(empty);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const save = async (id: string, patch: Record<string, any>) => {
    const { error } = await supabase.from("deal_policies").update(patch as any).eq("id", id);
    if (error) toast.error(error.message); else refresh();
  };
  const add = async () => {
    if (!draft.cover_note_number.trim() && !draft.policy_number.trim()) return toast.error("Enter a cover note or policy number");
    const next = rows.reduce((m: number, r: any) => Math.max(m, r.row_number), 0) + 1;
    const { error } = await supabase.from("deal_policies").insert({
      ...draft, cover_note_number: draft.cover_note_number.trim() || null,
      policy_number: draft.policy_number.trim() || null, deal_id: dealId, row_number: next,
    });
    if (error) toast.error(error.message); else { setDraft(empty); refresh(); toast.success("Row added"); }
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("deal_policies").delete().eq("id", id);
    if (error) toast.error(error.message); else refresh();
  };
  const tg = rows.reduce((a: number, r: any) => a + Number(r.gross_premium || 0), 0);
  const tn = rows.reduce((a: number, r: any) => a + Number(r.net_premium || 0), 0);
  return (
    <Card className="mt-4">
      <CardHeader><CardTitle className="text-base">Bulk Cover Note Details</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="text-left p-2">#</th><th className="text-left p-2">Cover Note</th>
              <th className="text-left p-2">Policy No.</th><th className="text-right p-2">Gross Premium</th>
              <th className="text-right p-2">Net Premium</th><th className="text-left p-2">Remarks</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="p-2 text-muted-foreground">No bulk cover notes saved for this deal yet. Add them below.</td></tr>
            )}
            {rows.map((r: any, i: number) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{i + 1}</td>
                <td className="p-2"><Input defaultValue={r.cover_note_number ?? ""} onBlur={(e) => e.target.value !== (r.cover_note_number ?? "") && save(r.id, { cover_note_number: e.target.value || null })}/></td>
                <td className="p-2"><Input defaultValue={r.policy_number ?? ""} onBlur={(e) => e.target.value !== (r.policy_number ?? "") && save(r.id, { policy_number: e.target.value || null })}/></td>
                <td className="p-2 text-right tabular-nums">{fmtPKR(Number(r.gross_premium))}</td>
                <td className="p-2 text-right tabular-nums">{fmtPKR(Number(r.net_premium))}</td>
                <td className="p-2"><Input defaultValue={r.remarks ?? ""} onBlur={(e) => e.target.value !== (r.remarks ?? "") && save(r.id, { remarks: e.target.value || null })}/></td>
                <td className="p-2"><div className="flex items-center gap-1"><Button size="sm" variant="ghost" onClick={() => remove(r.id)}>×</Button><DealRecordEditor table="deal_policies" title="Bulk Policy" record={r} defaults={{ deal_id: dealId }} onSaved={refresh} /></div></td>
              </tr>
            ))}
            <tr className="border-t">
              <td className="p-2">+</td>
              <td className="p-2"><Input value={draft.cover_note_number} onChange={(e) => setDraft({ ...draft, cover_note_number: e.target.value })}/></td>
              <td className="p-2"><Input value={draft.policy_number} onChange={(e) => setDraft({ ...draft, policy_number: e.target.value })}/></td>
              <td className="p-2"><MoneyInput value={draft.gross_premium} onChange={(v) => setDraft({ ...draft, gross_premium: v })}/></td>
              <td className="p-2"><MoneyInput value={draft.net_premium} onChange={(v) => setDraft({ ...draft, net_premium: v })}/></td>
              <td className="p-2"><Input value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })}/></td>
              <td className="p-2"><Button size="sm" variant="outline" onClick={add}>Add</Button></td>
            </tr>
          </tbody>
          <tfoot className="border-t font-medium">
            <tr><td className="p-2" colSpan={3}>Totals ({rows.length})</td>
              <td className="p-2 text-right tabular-nums">{fmtPKR(tg)}</td>
              <td className="p-2 text-right tabular-nums">{fmtPKR(tn)}</td><td colSpan={2}></td></tr>
          </tfoot>
        </table>
      </CardContent>
    </Card>
  );
}

function TravelPostingSection({ dealId, posting }: { dealId: string; posting: { header: any; rows: any[]; transfers?: any[] } | null }) {
  const qc = useQueryClient();
  const header = posting?.header;
  const rows = posting?.rows ?? [];
  const transfers = posting?.transfers ?? [];
  const { hasRole: hasRoleTP } = useAuth();
  const canEditPayables = hasRoleTP(["admin", "management"]);
  const ownPayable = (r: any) => r.payable_own != null ? Number(r.payable_own) : Number(r.premium || 0) - Number(r.premium || 0) * Number(r.commission_percentage || 0) / 100;
  const totalOwnPayable = rows.reduce((a, r) => a + ownPayable(r), 0);
  const totalTransferred = transfers.reduce((a, t) => a + Number(t.amount || 0), 0);
  const tDiff = Math.round(totalTransferred - totalOwnPayable);
  const tStatus = transfers.length === 0 ? "pending" : tDiff === 0 ? "matched" : tDiff > 0 ? "excess" : "deficit";
  const destLabel = (t: any) => !t.agent_payment_destination ? "—" : t.payment_destination === "insurance_company" ? "Paid directly to Insurance Company" : t.payment_destination === "company" ? "Paid to Company (receivable)" : "—";

  const exportExcel = async () => {
    const XLSX = await import("xlsx");
    const policySheet = [
      ["Sr. No", "Travel Agent", "Date of Issued", "Policy No.", "Premium", "Commission %", "Commission Amount", "Payable to own company", "Payable to Insurance Co.", "Loading", "Agent Name", "Remarks"],
      ...rows.map((r) => {
        const prem = Number(r.premium || 0);
        const ins = prem - prem * 0.45;
        return [r.sr_no, r.travel_agent ?? "", r.date_issued ?? "", r.policy_number ?? "", prem, Number(r.commission_percentage || 0),
          prem * Number(r.commission_percentage || 0) / 100, ownPayable(r), ins, ownPayable(r) - ins, r.agent_name ?? "", r.remarks ?? ""];
      }),
      ["Totals", "", "", "", totalPremium, "", rows.reduce((a, r) => a + Number(r.premium || 0) * Number(r.commission_percentage || 0) / 100, 0), totalOwnPayable],
    ];
    const transferSheet = [
      ["Sr. No", "Date", "Bank Name", "Amount", "TID", "Agent", "Agent Payment Destination"],
      ...transfers.map((t, i) => [t.sr_no ?? i + 1, t.transfer_date ?? "", t.bank_name ?? "", Number(t.amount || 0), t.tid ?? "", t.agent ?? "", destLabel(t)]),
      ["Total Transferred", "", "", totalTransferred],
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(policySheet), "Policies");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(transferSheet), "Amount Transfers");
    XLSX.writeFile(wb, `travel-posting-${dealId.slice(0, 8)}.xlsx`);
  };
  const [totalPolicy, setTotalPolicy] = useState(header?.total_policy_amount ?? 0);
  const [totalPost, setTotalPost] = useState(header?.total_posting_amount ?? 0);
  const [from, setFrom] = useState(header?.posting_from ?? "");
  const [to, setTo] = useState(header?.posting_to ?? "");
  useEffect(() => {
    if (header) {
      setTotalPolicy(header.total_policy_amount);
      setTotalPost(header.total_posting_amount);
      setFrom(header.posting_from ?? "");
      setTo(header.posting_to ?? "");
    }
  }, [header]);

  const totalPremium = rows.reduce((a, r) => a + Number(r.premium || 0), 0);
  const insPayable = (r: any) => r.payable_insurance != null ? Number(r.payable_insurance) : Number(r.premium || 0) * 0.55;
  const totalInsPayable = rows.reduce((a, r) => a + insPayable(r), 0);
  // Posting amount is reconciled against Payable to own company (premium − commission), to the whole rupee.
  const diff = Math.round(totalOwnPayable - Number(totalPost || 0));
  const status = Number(totalPost) === 0 ? "pending" : diff === 0 ? "balanced" : diff > 0 ? "excess" : "deficit";
  const badgeCls: Record<string,string> = {
    balanced: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
    excess: "bg-red-500/15 text-red-600 border-red-500/30",
    deficit: "bg-amber-500/15 text-amber-600 border-amber-500/30",
    pending: "bg-muted text-muted-foreground",
  };

  const saveHeader = async () => {
    if (Number(totalPolicy) <= 0 || Number(totalPost) <= 0) return toast.error("Enter Total Policy & Total Posting amounts");
    if (from && to && to < from) return toast.error("To Date cannot be earlier than From Date");
    const payload: any = { deal_id: dealId, total_policy_amount: totalPolicy, total_posting_amount: totalPost, posting_from: from || null, posting_to: to || null };
    const { error } = header
      ? await supabase.from("travel_postings").update(payload).eq("id", header.id)
      : await supabase.from("travel_postings").insert(payload);
    if (error) toast.error(error.message);
    else { toast.success("Posting header saved"); qc.invalidateQueries({ queryKey: ["travel-posting", dealId] }); }
  };

  const addRow = async () => {
    if (!header) return toast.error("Save posting header first");
    const { error } = await supabase.from("travel_posting_rows").insert({
      posting_id: header.id, sr_no: rows.length + 1, premium: 0, commission_percentage: 0,
    });
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["travel-posting", dealId] });
  };

  const updateRow = async (id: string, patch: any) => {
    // Travel policy numbers must be unique across every record in the system
    if (typeof patch.policy_number === "string" && patch.policy_number.trim()) {
      const { data: conflict } = await supabase.rpc("travel_policy_conflict" as any, {
        _policy_number: patch.policy_number, _exclude_row_id: id,
      } as any);
      const hit = Array.isArray(conflict) ? conflict[0] : conflict;
      if (hit) {
        toast.error(
          `Policy number already exists — ${hit.source ?? "record"}${hit.reference ? ` (${hit.reference})` : ""}. Enter a unique policy number.`,
        );
        qc.invalidateQueries({ queryKey: ["travel-posting", dealId] });
        return;
      }
    }
    const { error } = await supabase.from("travel_posting_rows").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["travel-posting", dealId] });
  };

  const deleteRow = async (id: string) => {
    const { error } = await supabase.from("travel_posting_rows").delete().eq("id", id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["travel-posting", dealId] });
  };

  const refreshPosting = () => qc.invalidateQueries({ queryKey: ["travel-posting", dealId] });

  const [full, setFull] = useState(false);

  const content = (
    <div className="space-y-4 text-sm">
        <div className="grid sm:grid-cols-4 gap-3">
          <Field label="Total Policy Amount *"><MoneyInput value={totalPolicy} onChange={(v) => setTotalPolicy(v)}/></Field>
          <Field label="Total Posting Amount *"><MoneyInput value={totalPost} onChange={(v) => setTotalPost(v)}/></Field>
          <Field label="Posting From *"><DateField value={from} onChange={setFrom} placeholder="From date"/></Field>
          <Field label="Posting To *"><DateField value={to} onChange={setTo} placeholder="To date"/></Field>
        </div>
        <div className="flex justify-end">
          <Button size="sm" onClick={saveHeader}>{header ? "Update Header" : "Save Header"}</Button>
        </div>

        {header && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left p-2">Sr</th>
                  <th className="text-left p-2">Travel Agent</th>
                  <th className="text-left p-2">Date Issued</th>
                  <th className="text-left p-2">Policy #</th>
                  <th className="text-right p-2">Premium</th>
                  <th className="text-right p-2">Comm %</th>
                  <th className="text-right p-2">Comm Amt</th>
                  <th className="text-right p-2">Payable to own company</th>
                  <th className="text-right p-2">Payable to Insurance Co.</th>
                  <th className="text-left p-2">Agent Name</th>
                  <th className="text-left p-2">Remarks</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const commAmt = Number(r.premium || 0) * Number(r.commission_percentage || 0) / 100;
                  return (
                    <tr key={r.id} className="border-t">
                      <td className="p-2">{r.sr_no}</td>
                      <td className="p-2"><Input className="h-8" defaultValue={r.travel_agent ?? ""} onBlur={e => updateRow(r.id, { travel_agent: e.target.value })}/></td>
                      <td className="p-2"><DateField value={r.date_issued ?? ""} onChange={(v) => updateRow(r.id, { date_issued: v || null })} className="h-8" placeholder="Date"/></td>
                      <td className="p-2"><Input className="h-8" defaultValue={r.policy_number ?? ""} onBlur={e => updateRow(r.id, { policy_number: e.target.value })}/></td>
                      <td className="p-2"><Input type="number" step="0.01" className="h-8 text-right" defaultValue={r.premium ?? 0} onBlur={e => updateRow(r.id, { premium: Number(e.target.value) || 0 })}/></td>
                      <td className="p-2"><Input type="number" step="0.001" className="h-8 text-right" defaultValue={Number(r.commission_percentage) || ""} onBlur={e => updateRow(r.id, { commission_percentage: Number(e.target.value) || 0 })}/></td>
                      <td className="p-2 text-right tabular-nums">{fmtPKR(commAmt)}{(r as any).commission_approval && (
                        <div className="mt-1 flex flex-col items-end gap-1">
                          <Badge variant={(r as any).commission_approval === "approved" ? "default" : (r as any).commission_approval === "rejected" ? "destructive" : "secondary"} className="text-[10px]">
                            {(r as any).commission_approval === "pending" ? "Above 45% · Pending" : (r as any).commission_approval === "approved" ? "Above 45% · Approved" : "Above 45% · Rejected"}
                          </Badge>
                          {canEditPayables && (r as any).commission_approval !== "approved" && <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => updateRow(r.id, { commission_approval: "approved" } as any)}>Approve</Button>}
                          {canEditPayables && (r as any).commission_approval !== "rejected" && <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => updateRow(r.id, { commission_approval: "rejected" } as any)}>Reject</Button>}
                        </div>)}</td>
                      <td className="p-2 text-right tabular-nums">{canEditPayables
                        ? <Input type="number" step="0.01" className="h-8 text-right min-w-[110px]" key={`po-${r.id}-${r.payable_own}`} defaultValue={Math.round(ownPayable(r) * 100) / 100} onBlur={e => { const v = e.target.value.trim(); if (v !== "" && Number(v) === Math.round(ownPayable(r) * 100) / 100) return; updateRow(r.id, { payable_own: v === "" ? null : Number(v) }); }}/>
                        : fmtPKR(ownPayable(r))}</td>
                      <td className="p-2 text-right tabular-nums">{canEditPayables
                        ? <Input type="number" step="0.01" className="h-8 text-right min-w-[110px]" key={`pi-${r.id}-${r.payable_insurance}`} defaultValue={Math.round(insPayable(r) * 100) / 100} onBlur={e => { const v = e.target.value.trim(); if (v !== "" && Number(v) === Math.round(insPayable(r) * 100) / 100) return; updateRow(r.id, { payable_insurance: v === "" ? null : Number(v) }); }}/>
                        : fmtPKR(insPayable(r))}<div className="text-[10px] text-muted-foreground">Loading: {fmtPKR(ownPayable(r) - insPayable(r))}</div></td>
                      <td className="p-2"><Input className="h-8" defaultValue={r.agent_name ?? ""} onBlur={e => updateRow(r.id, { agent_name: e.target.value })}/></td>
                      <td className="p-2"><Input className="h-8" defaultValue={r.remarks ?? ""} onBlur={e => updateRow(r.id, { remarks: e.target.value })}/></td>
                      <td className="p-2"><div className="flex items-center gap-1"><Button size="sm" variant="ghost" onClick={() => deleteRow(r.id)}>×</Button><DealRecordEditor table="travel_posting_rows" title="Travel Policy" record={r} defaults={{ posting_id: header.id }} onSaved={refreshPosting} /></div></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t font-medium">
                <tr>
                  <td className="p-2" colSpan={4}>Totals</td>
                  <td className="p-2 text-right tabular-nums">{fmtPKR(totalPremium)}</td>
                  <td></td>
                  <td className="p-2 text-right tabular-nums">{fmtPKR(rows.reduce((a,r)=>a+(Number(r.premium||0)*Number(r.commission_percentage||0)/100),0))}</td>
                  <td className="p-2 text-right tabular-nums">{fmtPKR(totalOwnPayable)}</td>
                  <td className="p-2 text-right tabular-nums">{fmtPKR(totalInsPayable)}<div className="text-[10px] font-normal text-muted-foreground">Loading: {fmtPKR(totalOwnPayable - totalInsPayable)}</div></td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
            <div className="flex items-center justify-between mt-3">
              <Button size="sm" variant="outline" onClick={addRow}>+ Add Row</Button>
              <div className="text-xs">
                {status === "excess" && <span className="text-red-600">Excess: {fmtPKR(diff)}</span>}
                {status === "deficit" && <span className="text-amber-600">Deficit: {fmtPKR(-diff)}</span>}
                {status === "balanced" && <span className="text-emerald-600">Matched ✓</span>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Deal cannot progress to Won until posting is Balanced.</p>

            <div className="space-y-3 pt-4 mt-4 border-t">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Amount Transfer Details</h4>
                <DealRecordEditor table="travel_posting_transfers" title="Transfer" defaults={{ posting_id: header.id }} onSaved={refreshPosting} />
                <Badge variant="outline" className={badgeCls[tStatus === "matched" ? "balanced" : tStatus]}>{tStatus.toUpperCase()}</Badge>
              </div>
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="text-left p-2">Sr. No</th>
                    <th className="text-left p-2">Date</th>
                    <th className="text-left p-2">Bank Name</th>
                    <th className="text-right p-2">Amount</th>
                    <th className="text-left p-2">TID</th>
                    <th className="text-left p-2">Agent</th>
                    <th className="text-left p-2">Agent Payment Destination</th>
                    {canEditPayables && <th className="p-2">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {transfers.length === 0 && (
                    <tr className="border-t"><td colSpan={7} className="p-2 text-muted-foreground">No transfers saved.</td></tr>
                  )}
                  {transfers.map((t, i) => (
                    <tr key={t.id} className="border-t">
                      <td className="p-2">{t.sr_no ?? i + 1}</td>
                      <td className="p-2">{t.transfer_date ? fmtDate(t.transfer_date) : "—"}</td>
                      <td className="p-2">{t.bank_name || "—"}</td>
                      <td className="p-2 text-right tabular-nums">{fmtPKR(Number(t.amount || 0))}</td>
                      <td className="p-2">{t.tid || "—"}</td>
                      <td className="p-2">{t.agent || "—"}</td>
                      <td className="p-2">{destLabel(t)}</td>
                      {canEditPayables && <td className="p-2"><div className="flex items-center gap-1"><DealRecordEditor table="travel_posting_transfers" title="Transfer" record={t} defaults={{ posting_id: header.id }} onSaved={refreshPosting} /><DealRecordDelete table="travel_posting_transfers" title="Transfer" record={t} onSaved={refreshPosting} /></div></td>}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t font-medium">
                  <tr>
                    <td className="p-2" colSpan={3}>Total Transferred</td>
                    <td className="p-2 text-right tabular-nums">{fmtPKR(totalTransferred)}</td>
                    <td colSpan={3}></td>
                  </tr>
                </tfoot>
              </table>
              <p className="text-xs">
                {tStatus === "matched" && <span className="text-emerald-600">Transfers match Payable to own company ✓</span>}
                {tStatus === "excess" && <span className="text-red-600">Excess by {fmtPKR(tDiff)}</span>}
                {tStatus === "deficit" && <span className="text-amber-600">Deficit by {fmtPKR(-tDiff)}</span>}
              </p>
            </div>
          </div>
        )}
    </div>
  );

  return (
    <Card className="mt-4 border-blue-500/30">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2">
          Travel Posting
          <Badge variant="outline" className={badgeCls[status]}>{status === "balanced" ? "MATCHED" : status.toUpperCase()}</Badge>
        </CardTitle>
        <div className="flex gap-2">
          {header && <DealRecordDelete table="travel_postings" title="Travel Posting" record={header} onSaved={refreshPosting} />}
          <Button size="sm" variant="outline" disabled={!header} onClick={exportExcel}>Export to Excel</Button>
          <Button size="sm" variant="outline" onClick={() => setFull(true)}><Maximize2 className="w-4 h-4 mr-1"/>Full Screen</Button>
        </div>
      </CardHeader>
      <CardContent>
        {header && <div className="mb-4"><TravelPostingStatus postingId={header.id} /></div>}
        {content}
      </CardContent>
      <Dialog open={full} onOpenChange={setFull}>
        <DialogContent className="max-w-[98vw] w-[98vw] h-[94vh] max-h-[94vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Travel Posting
              <Badge variant="outline" className={badgeCls[status]}>{status.toUpperCase()}</Badge>
            </DialogTitle>
          </DialogHeader>
          {header && <TravelPostingStatus postingId={header.id} />}
          {content}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex items-start justify-between gap-4"><span className="text-muted-foreground">{k}</span><span className="text-right">{v}</span></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}

function DownloadAllButton({ docs, zipName }: { docs: any[]; zipName: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="outline" disabled={busy} onClick={async () => {
      setBusy(true);
      try { await downloadAllDocs(docs, zipName); } finally { setBusy(false); }
    }}>{busy ? "Preparing…" : `Download All (${docs.length})`}</Button>
  );
}
