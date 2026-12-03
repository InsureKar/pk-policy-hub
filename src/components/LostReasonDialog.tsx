import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const LOST_WITH_REASON = "Lost with Reason";

/** Asks for the reason before moving a deal to "Lost with Reason"; cancelling keeps the current stage. */
export function LostReasonDialog({ dealId, stageId, onClose, onSaved }: { dealId: string | null; stageId: string | null; onClose: () => void; onSaved: () => void }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (dealId) setReason(""); }, [dealId]);
  const save = async () => {
    if (saving || !dealId || !stageId) return;
    if (!reason.trim()) return toast.error("Please write the reason the deal was lost");
    setSaving(true);
    const { error } = await supabase.from("deals").update({ stage_id: stageId, lost_reason: reason.trim() }).eq("id", dealId);
    if (!error) await supabase.from("deal_stage_remarks").insert({ deal_id: dealId, stage_id: stageId, remark: `Lost reason: ${reason.trim()}` });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Deal moved to Lost with Reason");
    onSaved();
  };
  return (
    <Dialog open={!!dealId} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Reason for Lost</DialogTitle></DialogHeader>
        <div className="space-y-1"><Label>Reason *</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why was this deal lost?" /></div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Mark Lost"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
