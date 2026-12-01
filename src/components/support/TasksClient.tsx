"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createTaskAction,
  updateTaskStatusAction,
} from "@/actions/support.actions";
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
import { Check, Plus } from "lucide-react";

export interface TaskListItem {
  id: string;
  title: string;
  priority: string;
  status: string;
  dueDate: string | null;
  assigneeName: string | null;
  createdAt: string;
}

export function TasksClient({ tasks }: { tasks: TaskListItem[] }) {
  const [search, setSearch] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.assigneeName ?? "").toLowerCase().includes(q),
    );
  }, [tasks, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    startTransition(async () => {
      const res = await createTaskAction({ title: newTitle.trim(), priority: "medium" });
      if (res.error) toast.error(res.error);
      else {
        setNewTitle("");
        toast.success("Task created");
      }
    });
  };

  const handleComplete = (id: string) => {
    startTransition(async () => {
      const res = await updateTaskStatusAction({ id, status: "done" });
      if (res.error) toast.error(res.error);
      else toast.success("Task marked done");
    });
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} tasks visible in your scope.
          </p>
        </div>
        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New task title..."
            className="w-64 h-9"
          />
          <Button type="submit" size="sm" disabled={isPending}>
            <Plus className="h-4 w-4 mr-1" /> Add Task
          </Button>
        </form>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search task title or assignee..."
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Title</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-semibold">{t.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {t.assigneeName ?? "—"}
                  </TableCell>
                  <TableCell className="capitalize">{t.priority}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {fmtDate(t.dueDate)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {t.status !== "done" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => handleComplete(t.id)}
                        aria-label="Mark done"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                    No tasks found.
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
