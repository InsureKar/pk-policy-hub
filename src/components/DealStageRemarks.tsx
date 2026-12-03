import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

/** Stage-wise remarks: append-only, oldest first, each with author and date/time. */
export function DealStageRemarks({ dealId, currentStageId, stages, profiles }: { dealId: string; currentStageId: string | null; stages: Array<{ id: string; name: string }>; profiles: Array<{ id: string; full_name: string | null }> }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const { data: remarks = [] } = useQuery({
    queryKey: ["deal-stage-remarks", dealId],
    queryFn: async () => {
      const { data, error } = await supabase.from("deal_stage_remarks").select("id, stage_id, remark, created_by, created_at").eq("deal_id", dealId).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const stageName = (id: string | null) => stages.find(s => s.id === id)?.name ?? "—";
  const who = (id: string) => profiles.find(p => p.id === id)?.full_name ?? "—";
  const add = async () => {
    if (saving) return;
    if (!text.trim()) return toast.error("Write a remark first");
    setSaving(true);
    const { error } = await supabase.from("deal_stage_remarks").insert({ deal_id: dealId, stage_id: currentStageId, remark: text.trim() });
    setSaving(false);
    if (error) return toast.error(error.message);
    setText("");
    qc.invalidateQueries({ queryKey: ["deal-stage-remarks", dealId] });
  };
  const grouped = remarks.reduce<Array<{ stageId: string | null; items: typeof remarks }>>((acc, r) => {
    const last = acc[acc.length - 1];
    if (last && last.stageId === r.stage_id) last.items.push(r); else acc.push({ stageId: r.stage_id, items: [r] });
    return acc;
  }, []);
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Stage Remarks</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">Add a remark under the current stage: <Badge variant="secondary">{stageName(currentStageId)}</Badge></div>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a remark…" />
          <Button size="sm" onClick={add} disabled={saving}>{saving ? "Saving…" : "Add Remark"}</Button>
        </div>
        {grouped.length === 0 ? <div className="text-sm text-muted-foreground">No remarks yet.</div> : grouped.map((g, i) => (
          <div key={i} className="space-y-2">
            <Badge variant="outline">{stageName(g.stageId)}</Badge>
            {g.items.map(r => (
              <div key={r.id} className="border-l-2 pl-3">
                <div className="text-sm whitespace-pre-wrap">{r.remark}</div>
                <div className="text-xs text-muted-foreground">{who(r.created_by)} · {new Date(r.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
