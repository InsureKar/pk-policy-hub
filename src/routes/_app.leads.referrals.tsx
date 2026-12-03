import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmtDate } from "@/lib/format";
import { toast } from "sonner";
import { FileDown, Plus, Upload, UserPlus } from "lucide-react";

export const Route = createFileRoute("/_app/leads/referrals")({ component: ReferralLeadsPage });

const STATUSES = ["new", "contacted", "converted", "lost"] as const;
const NONE = "__none__";
type Person = { id: string; full_name: string; phone: string | null; email: string | null; cnic: string | null; city: string | null; notes: string | null; linked_user_id: string | null };
type Lead = { id: string; referral_person_id: string; lead_name: string; phone: string | null; email: string | null; product: string | null; city: string | null; notes: string | null; status: string; assigned_to: string | null; assigned_by: string | null; assigned_at: string | null; uploaded_by: string | null; created_at: string };
type ImportRow = { row: number; referral: string; referral_person_id?: string; lead_name: string; phone: string; email: string; product: string; city: string; notes: string; errors: string[] };

function ReferralLeadsPage() {
  const { user, hasRole } = useAuth();
  const qc = useQueryClient();
  const isMgr = hasRole(["admin", "management"]);
  const [tab, setTab] = useState<"leads" | "persons">("leads");
  const [search, setSearch] = useState("");
  const [personFilter, setPersonFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["referral-leads"],
    enabled: !!user,
    queryFn: async () => {
      const [persons, leads, people] = await Promise.all([
        supabase.from("referral_persons").select("*").order("full_name"),
        supabase.from("referral_leads").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("id, full_name").order("full_name"),
      ]);
      if (persons.error) throw persons.error;
      if (leads.error) throw leads.error;
      return { persons: (persons.data ?? []) as Person[], leads: (leads.data ?? []) as Lead[], people: (people.data ?? []) as Array<{ id: string; full_name: string | null }> };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["referral-leads"] });
  const nameOf = (id: string | null) => (id && data?.people.find(p => p.id === id)?.full_name) || "—";
  const personById = useMemo(() => new Map((data?.persons ?? []).map(p => [p.id, p])), [data]);
  const canAssign = (l: Lead) => isMgr || personById.get(l.referral_person_id)?.linked_user_id === user?.id;

  const leads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.leads ?? []).filter(l =>
      (personFilter === "all" || l.referral_person_id === personFilter) &&
      (statusFilter === "all" || l.status === statusFilter) &&
      (!q || [l.lead_name, l.phone, l.email, l.product, l.city, personById.get(l.referral_person_id)?.full_name].some(v => v?.toLowerCase().includes(q))));
  }, [data, search, personFilter, statusFilter, personById]);

  const updateLead = async (id: string, patch: Partial<Lead>) => {
    const { error } = await supabase.from("referral_leads").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Lead updated");
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Referral Leads</h1>
          <p className="text-sm text-muted-foreground">People who refer business to Insurekar and the leads they bring.</p>
        </div>
        {isMgr && (
          <div className="flex flex-wrap gap-2">
            <PersonDialog people={data?.people ?? []} onSaved={refresh} />
            <LeadDialog persons={data?.persons ?? []} people={data?.people ?? []} onSaved={refresh} />
            <ImportDialog persons={data?.persons ?? []} onSaved={refresh} />
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Button variant={tab === "leads" ? "default" : "outline"} size="sm" onClick={() => setTab("leads")}>Leads ({data?.leads.length ?? 0})</Button>
        <Button variant={tab === "persons" ? "default" : "outline"} size="sm" onClick={() => setTab("persons")}>Referral Persons ({data?.persons.length ?? 0})</Button>
      </div>

      {tab === "leads" ? (
        <Card><CardContent className="p-4 space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <Input placeholder="Search leads…" value={search} onChange={e => setSearch(e.target.value)} />
            <Select value={personFilter} onValueChange={setPersonFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All referral persons</SelectItem>{data?.persons.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Lead</TableHead><TableHead>Contact</TableHead><TableHead>Product</TableHead>
                <TableHead>Referred By</TableHead><TableHead>Uploaded By</TableHead>
                <TableHead>Assigned To</TableHead><TableHead>Assigned By</TableHead><TableHead>Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {isLoading ? <TableRow><TableCell colSpan={8}>Loading…</TableCell></TableRow> :
                 leads.length === 0 ? <TableRow><TableCell colSpan={8} className="text-muted-foreground">No referral leads.</TableCell></TableRow> :
                 leads.map(l => (
                  <TableRow key={l.id}>
                    <TableCell><div className="font-medium">{l.lead_name}</div><div className="text-xs text-muted-foreground">{fmtDate(l.created_at)}{l.city ? ` · ${l.city}` : ""}</div></TableCell>
                    <TableCell className="text-sm">{l.phone || "—"}<div className="text-xs text-muted-foreground">{l.email}</div></TableCell>
                    <TableCell>{l.product || "—"}</TableCell>
                    <TableCell>{personById.get(l.referral_person_id)?.full_name ?? "—"}</TableCell>
                    <TableCell>{nameOf(l.uploaded_by)}</TableCell>
                    <TableCell className="min-w-44">
                      {canAssign(l) ? (
                        <Select value={l.assigned_to ?? NONE} onValueChange={v => updateLead(l.id, { assigned_to: v === NONE ? null : v })}>
                          <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                          <SelectContent><SelectItem value={NONE}>Unassigned</SelectItem>{data?.people.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
                        </Select>
                      ) : nameOf(l.assigned_to)}
                    </TableCell>
                    <TableCell className="text-sm">{nameOf(l.assigned_by)}<div className="text-xs text-muted-foreground">{l.assigned_at ? fmtDate(l.assigned_at) : ""}</div></TableCell>
                    <TableCell>
                      {canAssign(l) ? (
                        <Select value={l.status} onValueChange={v => updateLead(l.id, { status: v })}>
                          <SelectTrigger className="h-8 w-32 capitalize"><SelectValue /></SelectTrigger>
                          <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                        </Select>
                      ) : <Badge variant="outline" className="capitalize">{l.status}</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="p-4 overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>CNIC</TableHead><TableHead>City</TableHead><TableHead>CRM Login</TableHead><TableHead>Leads</TableHead>{isMgr && <TableHead />}</TableRow></TableHeader>
            <TableBody>
              {(data?.persons ?? []).map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.full_name}</TableCell>
                  <TableCell>{p.phone || "—"}</TableCell><TableCell>{p.email || "—"}</TableCell>
                  <TableCell>{p.cnic || "—"}</TableCell><TableCell>{p.city || "—"}</TableCell>
                  <TableCell>{nameOf(p.linked_user_id)}</TableCell>
                  <TableCell>{data?.leads.filter(l => l.referral_person_id === p.id).length ?? 0}</TableCell>
                  {isMgr && <TableCell><PersonDialog person={p} people={data?.people ?? []} onSaved={refresh} /></TableCell>}
                </TableRow>
              ))}
              {(data?.persons.length ?? 0) === 0 && <TableRow><TableCell colSpan={8} className="text-muted-foreground">No referral persons yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}
    </div>
  );
}

function PersonDialog({ person, people, onSaved }: { person?: Person; people: Array<{ id: string; full_name: string | null }>; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const empty = { full_name: "", phone: "", email: "", cnic: "", city: "", notes: "", linked_user_id: "" };
  const [f, setF] = useState(empty);
  const openIt = () => { setF(person ? { full_name: person.full_name, phone: person.phone ?? "", email: person.email ?? "", cnic: person.cnic ?? "", city: person.city ?? "", notes: person.notes ?? "", linked_user_id: person.linked_user_id ?? "" } : empty); setOpen(true); };
  const save = async () => {
    if (saving) return;
    if (!f.full_name.trim()) return toast.error("Name is required");
    setSaving(true);
    const row = { full_name: f.full_name.trim(), phone: f.phone || null, email: f.email || null, cnic: f.cnic || null, city: f.city || null, notes: f.notes || null, linked_user_id: f.linked_user_id || null };
    const { error } = person ? await supabase.from("referral_persons").update(row).eq("id", person.id) : await supabase.from("referral_persons").insert(row);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Referral person saved"); setOpen(false); onSaved();
  };
  return (<>
    <Button size="sm" variant={person ? "ghost" : "outline"} onClick={openIt}>{person ? "Edit" : <><UserPlus className="h-4 w-4 mr-1" />Add Referral Person</>}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>{person ? "Edit" : "Add"} Referral Person</DialogTitle></DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["full_name", "phone", "email", "cnic", "city"] as const).map(k => (
          <div key={k} className="space-y-1"><Label>{({ full_name: "Name *", phone: "Phone", email: "Email", cnic: "CNIC", city: "City" })[k]}</Label><Input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
        <div className="space-y-1"><Label>CRM Login (optional)</Label>
          <Select value={f.linked_user_id || NONE} onValueChange={v => setF({ ...f, linked_user_id: v === NONE ? "" : v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={NONE}>None</SelectItem>{people.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes</Label><Textarea value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></div>
      </div>
      <DialogFooter><Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>);
}

function LeadDialog({ persons, people, onSaved }: { persons: Person[]; people: Array<{ id: string; full_name: string | null }>; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const empty = { referral_person_id: "", lead_name: "", phone: "", email: "", product: "", city: "", notes: "", assigned_to: "" };
  const [f, setF] = useState(empty);
  const save = async () => {
    if (saving) return;
    if (!f.referral_person_id) return toast.error("Select the referral person");
    if (!f.lead_name.trim()) return toast.error("Lead name is required");
    setSaving(true);
    const { error } = await supabase.from("referral_leads").insert({ ...f, lead_name: f.lead_name.trim(), phone: f.phone || null, email: f.email || null, product: f.product || null, city: f.city || null, notes: f.notes || null, assigned_to: f.assigned_to || null });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Lead added"); setOpen(false); setF(empty); onSaved();
  };
  return (<>
    <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />Add Lead</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>Add Referral Lead</DialogTitle></DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label>Referred By *</Label>
          <Select value={f.referral_person_id} onValueChange={v => setF({ ...f, referral_person_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select referral person" /></SelectTrigger>
            <SelectContent>{persons.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {(["lead_name", "phone", "email", "product", "city"] as const).map(k => (
          <div key={k} className="space-y-1"><Label>{({ lead_name: "Lead Name *", phone: "Phone", email: "Email", product: "Product", city: "City" })[k]}</Label><Input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
        <div className="space-y-1"><Label>Assign To</Label>
          <Select value={f.assigned_to || NONE} onValueChange={v => setF({ ...f, assigned_to: v === NONE ? "" : v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={NONE}>Unassigned</SelectItem>{people.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name || "—"}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2"><Label>Notes</Label><Textarea value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></div>
      </div>
      <DialogFooter><Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>);
}

const HEADERS = ["Referral Name", "Lead Name", "Phone", "Email", "Product", "City", "Notes"];

function ImportDialog({ persons, onSaved }: { persons: Person[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const template = () => {
    const ws = XLSX.utils.aoa_to_sheet([HEADERS, ["Ali Raza", "Ahmed Khan", "03001234567", "ahmed@example.com", "Motor", "Lahore", ""]]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Referral Leads");
    XLSX.writeFile(wb, "referral-leads-template.xlsx");
  };
  const onFile = async (file: File) => {
    const wb = XLSX.read(await file.arrayBuffer());
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
    const byName = new Map(persons.map(p => [p.full_name.trim().toLowerCase(), p.id]));
    const get = (r: Record<string, unknown>, h: string) => String(Object.entries(r).find(([k]) => k.trim().toLowerCase() === h.toLowerCase())?.[1] ?? "").trim();
    setRows(json.map((r, i) => {
      const referral = get(r, "Referral Name"); const lead_name = get(r, "Lead Name");
      const errors: string[] = [];
      const pid = byName.get(referral.toLowerCase());
      if (!referral) errors.push("Referral Name missing"); else if (!pid) errors.push(`No referral person named "${referral}" — add them first`);
      if (!lead_name) errors.push("Lead Name missing");
      return { row: i + 2, referral, referral_person_id: pid, lead_name, phone: get(r, "Phone"), email: get(r, "Email"), product: get(r, "Product"), city: get(r, "City"), notes: get(r, "Notes"), errors };
    }));
  };
  const valid = rows.filter(r => r.errors.length === 0);
  const doImport = async () => {
    if (saving || valid.length === 0) return;
    setSaving(true);
    const batch = `upload-${new Date().toISOString()}`;
    const { error } = await supabase.from("referral_leads").insert(valid.map(r => ({
      referral_person_id: r.referral_person_id!, lead_name: r.lead_name, phone: r.phone || null, email: r.email || null,
      product: r.product || null, city: r.city || null, notes: r.notes || null, upload_batch: batch })));
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(`Imported ${valid.length} lead(s)${rows.length - valid.length ? `, ${rows.length - valid.length} row(s) skipped with errors` : ""}`);
    setRows([]); setOpen(false); onSaved();
  };
  return (<>
    <Button size="sm" onClick={() => setOpen(true)}><Upload className="h-4 w-4 mr-1" />Upload Excel</Button>
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setRows([]); }}><DialogContent className="max-w-3xl">
      <DialogHeader><DialogTitle>Upload Referral Leads</DialogTitle></DialogHeader>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={template}><FileDown className="h-4 w-4 mr-1" />Download Template</Button>
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Choose File</Button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
      </div>
      {rows.length > 0 && (
        <div className="max-h-80 overflow-auto">
          <p className="text-sm mb-2">{valid.length} valid, {rows.length - valid.length} with errors.</p>
          <Table>
            <TableHeader><TableRow><TableHead>Row</TableHead><TableHead>Referral</TableHead><TableHead>Lead</TableHead><TableHead>Phone</TableHead><TableHead>Result</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map(r => (
              <TableRow key={r.row}><TableCell>{r.row}</TableCell><TableCell>{r.referral}</TableCell><TableCell>{r.lead_name}</TableCell><TableCell>{r.phone}</TableCell>
                <TableCell>{r.errors.length ? <span className="text-destructive text-xs">{r.errors.join("; ")}</span> : <Badge variant="outline">OK</Badge>}</TableCell></TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
      <DialogFooter><Button onClick={doImport} disabled={saving || valid.length === 0}>{saving ? "Importing…" : `Import ${valid.length} Lead(s)`}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>);
}
