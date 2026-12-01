"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { upsertUserPermissionAction } from "@/actions/permissions.actions";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtDate } from "@/lib/format";

const PERM_KEYS = [
  { key: "dashboard", label: "Overview Dashboard" },
  { key: "deals", label: "Deals & Policies" },
  { key: "clients", label: "Clients" },
  { key: "leads.referral", label: "Referral Leads" },
  { key: "accounts.receivables", label: "Accounts Receivable" },
  { key: "accounts.invoices", label: "Invoice Issue" },
  { key: "operations.travel", label: "Travel Posting" },
  { key: "operations.dispatch", label: "Dispatch Record" },
  { key: "operations.refunds", label: "Refunds" },
  { key: "operations.expenses", label: "Expenses" },
  { key: "tickets", label: "Service Desk / Tickets" },
];

const LEVELS = ["none", "view", "add", "edit", "full"] as const;

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface PermRow {
  id: string;
  userId: string;
  permKey: string;
  level: string;
}

interface AuditRow {
  id: string;
  targetUserId: string;
  changeType: string;
  createdAt: string;
}

export function PermissionsClient({
  users,
  perms,
  auditRows,
}: {
  users: UserRow[];
  perms: PermRow[];
  auditRows: AuditRow[];
}) {
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.id ?? "");
  const [isPending, startTransition] = useTransition();

  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.id,
        label: u.fullName || u.email,
        sublabel: `${u.email} (${u.role})`,
      })),
    [users],
  );

  const selectedUser = users.find((u) => u.id === selectedUserId);
  const permMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of perms) {
      if (p.userId === selectedUserId) map.set(p.permKey, p.level);
    }
    return map;
  }, [perms, selectedUserId]);

  const userNameMap = useMemo(
    () => new Map(users.map((u) => [u.id, u.fullName || u.email])),
    [users],
  );

  const handleSetLevel = (permKey: string, level: (typeof LEVELS)[number]) => {
    if (!selectedUserId) return;
    startTransition(async () => {
      const res = await upsertUserPermissionAction({
        userId: selectedUserId,
        permKey,
        level,
      });
      if (res.error) toast.error(res.error);
      else toast.success(`Updated ${permKey} → ${level}`);
    });
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          User Access &amp; Permissions
        </h1>
        <p className="text-sm text-muted-foreground">
          Default-deny screen permissions enforced in PostgreSQL &amp; Server Actions.
        </p>
      </div>

      <Tabs defaultValue="matrix">
        <TabsList>
          <TabsTrigger value="matrix">Permission Matrix</TabsTrigger>
          <TabsTrigger value="audit" badge={auditRows.length}>
            Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="matrix" className="space-y-4 mt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="w-full max-w-sm">
              <SearchableSelect
                options={userOptions}
                value={selectedUserId}
                onValueChange={setSelectedUserId}
                placeholder="Select user..."
                searchPlaceholder="Search staff by name or email..."
              />
            </div>
            {selectedUser && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Role:</span>
                <StatusBadge status={selectedUser.role} />
              </div>
            )}
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Permission</TableHead>
                    {LEVELS.map((lvl) => (
                      <TableHead key={lvl} className="text-center capitalize">
                        {lvl === "none" ? "No Access" : lvl}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PERM_KEYS.map((item) => {
                    const current = permMap.get(item.key) ?? "none";
                    return (
                      <TableRow key={item.key}>
                        <TableCell className="font-semibold">
                          {item.label}
                        </TableCell>
                        {LEVELS.map((lvl) => (
                          <TableCell key={lvl} className="text-center">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPending}
                              variant={current === lvl ? "default" : "outline"}
                              className="h-7 rounded-full px-3 text-xs capitalize"
                              onClick={() => handleSetLevel(item.key, lvl)}
                            >
                              {lvl}
                            </Button>
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>User</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditRows.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-semibold">
                        {userNameMap.get(a.targetUserId) ?? a.targetUserId}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {a.changeType.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {fmtDate(a.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {auditRows.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={3} className="text-center py-10 text-muted-foreground">
                        No permission changes recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
