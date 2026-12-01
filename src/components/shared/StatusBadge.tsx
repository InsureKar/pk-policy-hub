"use client";

import { Badge, type BadgeProps } from "@/components/ui/badge";

const STATUS_MAP: Record<string, { variant: BadgeProps["variant"]; label: string }> = {
  paid: { variant: "success", label: "Paid" },
  won: { variant: "success", label: "Won" },
  approved: { variant: "success", label: "Approved" },
  converted: { variant: "success", label: "Converted" },
  active: { variant: "info", label: "Active" },
  assigned_to_do: { variant: "info", label: "Assigned to DO" },
  assigned_to_team: { variant: "info", label: "Assigned to Team" },
  pending: { variant: "warning", label: "Pending" },
  partial: { variant: "warning", label: "Partial" },
  pending_approval: { variant: "warning", label: "Pending Approval" },
  unpaid: { variant: "destructive", label: "Unpaid" },
  overdue: { variant: "destructive", label: "Overdue" },
  rejected: { variant: "destructive", label: "Rejected" },
  lost: { variant: "secondary", label: "Lost" },
  discarded: { variant: "secondary", label: "Discarded" },
  unassigned: { variant: "outline", label: "Unassigned" },
  draft: { variant: "outline", label: "Draft" },
  sent: { variant: "info", label: "Sent" },
  corporate: { variant: "info", label: "Corporate" },
  individual: { variant: "secondary", label: "Individual" },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const key = (status ?? "").trim().toLowerCase().replace(/\s+/g, "_");
  const config = STATUS_MAP[key] ?? {
    variant: "outline" as const,
    label: status || "—",
  };
  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  );
}
