import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";

/** Reporting category of a lead stage: Junk and On Hold are their own categories, never Lost. */
export function stageCategory(s: { name: string; is_won?: boolean | null; is_lost?: boolean | null }): "active" | "won" | "lost" | "junk" | "on_hold" {
  const n = s.name.trim().toLowerCase();
  if (s.is_won) return "won";
  if (s.is_lost) return "lost";
  if (n === "junk") return "junk";
  if (n === "on hold") return "on_hold";
  return "active";
}
export const CATEGORY_LABEL = { active: "Active", won: "Won", lost: "Lost", junk: "Junk", on_hold: "On Hold" } as const;

export function StageMultiSelect({ stages, value, onChange }: { stages: Array<{ id: string; name: string }>; value: string[]; onChange: (ids: string[]) => void }) {
  const label = value.length === 0 ? "All stages" : value.length === 1 ? (stages.find(s => s.id === value[0])?.name ?? "1 stage") : `${value.length} stages`;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-[190px] justify-between font-normal"><span className="truncate">{label}</span><ChevronDown className="h-4 w-4 shrink-0 opacity-60" /></Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="max-h-72 overflow-y-auto space-y-1">
          {stages.map(s => (
            <label key={s.id} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted cursor-pointer">
              <Checkbox checked={value.includes(s.id)} onCheckedChange={() => toggle(s.id)} />{s.name}
            </label>
          ))}
        </div>
        <div className="flex justify-between border-t mt-2 pt-2">
          <Button size="sm" variant="ghost" onClick={() => onChange(stages.map(s => s.id))}>Select all</Button>
          <Button size="sm" variant="ghost" onClick={() => onChange([])}>Clear</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
