"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTicketAction } from "@/actions/support.actions";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SearchInput } from "@/components/shared/TableControls";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtDate } from "@/lib/format";
import { Plus } from "lucide-react";

export interface TicketListItem {
  id: string;
  ticketNumber: string;
  subject: string;
  department: string;
  priority: string;
  status: string;
  slaBreached: boolean;
  dueDate: string | null;
  assigneeName: string | null;
  createdAt: string;
}

export function TicketsClient({
  title,
  tickets,
}: {
  title: string;
  tickets: TicketListItem[];
}) {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q),
    );
  }, [tickets, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    startTransition(async () => {
      const res = await createTicketAction({
        subject: subject.trim(),
        department: "operations",
        priority: "medium",
      });
      if (res.error) toast.error(res.error);
      else {
        setSubject("");
        toast.success(`Ticket ${res.data?.ticketNumber ?? ""} created`);
      }
    });
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} service desk tickets.
          </p>
        </div>
        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="New ticket subject..."
            className="w-64 h-9"
          />
          <Button type="submit" size="sm" disabled={isPending}>
            <Plus className="h-4 w-4 mr-1" /> New Ticket
          </Button>
        </form>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search ticket # or subject..."
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Ticket #</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-semibold">{t.ticketNumber}</TableCell>
                  <TableCell className="font-semibold">{t.subject}</TableCell>
                  <TableCell className="capitalize text-muted-foreground">
                    {t.department}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {t.assigneeName ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {fmtDate(t.dueDate)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                    No tickets found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
