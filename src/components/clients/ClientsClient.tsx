"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SearchInput, SortableHead, type SortDirection } from "@/components/shared/TableControls";
import { fmtDate } from "@/lib/format";

export interface ClientListItem {
  id: string;
  clientType: string;
  companyName: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  cnic: string | null;
  city: string | null;
  createdAt: string;
}

type SortKey = "name" | "createdAt";

export function ClientsClient({ clients }: { clients: ClientListItem[] }) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? clients.filter(
          (c) =>
            c.companyName.toLowerCase().includes(q) ||
            (c.fullName && c.fullName.toLowerCase().includes(q)) ||
            (c.phone && c.phone.toLowerCase().includes(q)) ||
            (c.cnic && c.cnic.toLowerCase().includes(q)),
        )
      : clients;

    return [...list].sort((a, b) => {
      const factor = sortDir === "asc" ? 1 : -1;
      if (sortKey === "name") {
        const aName = a.companyName || a.fullName || "";
        const bName = b.companyName || b.fullName || "";
        return aName.localeCompare(bName) * factor;
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * factor;
    });
  }, [clients, search, sortKey, sortDir]);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} client profiles in your authorized scope.
          </p>
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search client name, phone, or CNIC..."
        />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortableHead
                  label="Company / Client"
                  active={sortKey === "name"}
                  direction={sortDir}
                  onSort={() => toggleSort("name")}
                />
                <TableHead>Type</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>CNIC</TableHead>
                <TableHead>City</TableHead>
                <SortableHead
                  label="Created"
                  active={sortKey === "createdAt"}
                  direction={sortDir}
                  onSort={() => toggleSort("createdAt")}
                />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold text-foreground">
                    {c.companyName || c.fullName || "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={c.clientType} />
                  </TableCell>
                  <TableCell className="tabular-nums">{c.phone ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {c.cnic ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.city ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {fmtDate(c.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    No clients found.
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
