"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import {
  LayoutDashboard,
  Briefcase,
  Users,
  Building2,
  UsersRound,
  Settings2,
  Database,
  LogOut,
  Shield,
  RefreshCw,
  BarChart3,
  KanbanSquare,
  DollarSign,
  UserCog,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon,
  Plus,
  Inbox,
  Target,
  UserSearch,
  Wallet,
  Receipt,
  FileText,
  CreditCard,
  CalendarClock,
  Wallet2,
  Landmark,
  TrendingUp,
  Award,
  HandCoins,
  ReceiptText,
  LifeBuoy,
  Ticket,
  FileSearch,
  PackageCheck,
  Boxes,
  History,
  Upload,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import insureSLogo from "@/assets/logo.png";
import type { UserRole } from "@/lib/rbac";

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
};

type NavGroup = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
  roles?: UserRole[];
  expandable?: boolean;
};

const groups: NavGroup[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    items: [{ to: "/dashboard", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Analytics",
    icon: BarChart3,
    roles: ["admin", "management", "team_lead"],
    items: [{ to: "/analytics", label: "Analytics", icon: BarChart3 }],
  },
  {
    label: "Sales",
    icon: Briefcase,
    items: [
      { to: "/deals", label: "Deals", icon: Briefcase },
      { to: "/deals/new", label: "New Deal", icon: Plus },
      { to: "/pipeline", label: "Pipeline", icon: KanbanSquare },
      { to: "/clients", label: "Clients", icon: Building2 },
      { to: "/leads/referral", label: "Referral Leads", icon: Inbox },
      {
        to: "/leads/referral/upload",
        label: "Bulk Upload Leads",
        icon: Upload,
        roles: ["admin", "management"],
      },
      {
        to: "/leads/unassigned",
        label: "Unassigned Leads",
        icon: Inbox,
        roles: ["admin"],
      },
      { to: "/tasks", label: "Tasks", icon: CalendarClock },
    ],
  },
  {
    label: "Operations",
    icon: RefreshCw,
    items: [
      { to: "/renewals", label: "Renewals", icon: RefreshCw },
      {
        to: "/income",
        label: "Income",
        icon: DollarSign,
        roles: ["admin", "management"],
      },
    ],
  },
  {
    label: "Admin",
    icon: UserCog,
    roles: ["admin", "management"],
    items: [
      { to: "/teams", label: "Teams", icon: UsersRound },
      {
        to: "/users",
        label: "User Management",
        icon: Users,
        roles: ["admin"],
      },
      { to: "/assets", label: "Assets", icon: Boxes },
      { to: "/permissions", label: "Access & Permissions", icon: Shield },
      { to: "/review", label: "Review User", icon: UserSearch },
      { to: "/targets", label: "Monthly Targets", icon: Target },
      { to: "/activity", label: "Activity Log", icon: History },
    ],
  },
  {
    label: "Accounts",
    icon: Wallet,
    items: [
      { to: "/accounts", label: "Dashboard", icon: LayoutDashboard },
      { to: "/accounts/receivables", label: "Receivables", icon: Receipt },
      {
        to: "/accounts/payables",
        label: "Payables",
        icon: Wallet,
        roles: ["admin", "management"],
      },
      {
        to: "/accounts/sales",
        label: "Sales",
        icon: TrendingUp,
        roles: ["admin", "management"],
      },
      {
        to: "/accounts/tax",
        label: "Tax",
        icon: Landmark,
        roles: ["admin", "management"],
      },
      {
        to: "/accounts/b2b",
        label: "B2B Commission",
        icon: HandCoins,
        roles: ["admin", "management"],
      },
      {
        to: "/accounts/installments",
        label: "Installments",
        icon: CalendarClock,
      },
      { to: "/accounts/invoices", label: "Invoices", icon: FileText },
      { to: "/accounts/payments", label: "Payments", icon: CreditCard },
      {
        to: "/accounts/reports",
        label: "Finance Reports",
        icon: BarChart3,
        roles: ["admin", "management", "team_lead"],
      },
    ],
  },
  {
    label: "Operations Dept",
    icon: Landmark,
    items: [
      {
        to: "/operations",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "management"],
      },
      {
        to: "/operations/underwriting",
        label: "Underwriting",
        icon: FileSearch,
      },
      {
        to: "/operations/payroll",
        label: "Payroll",
        icon: Wallet2,
        roles: ["admin", "management"],
      },
      {
        to: "/operations/commissions",
        label: "Commissions",
        icon: HandCoins,
        roles: ["admin", "management"],
      },
      {
        to: "/operations/performance",
        label: "Employee Performance",
        icon: Award,
        roles: ["admin", "management"],
      },
      {
        to: "/operations/expenses",
        label: "Expenses",
        icon: ReceiptText,
        roles: ["admin", "management"],
      },
      {
        to: "/operations/reimbursements",
        label: "Reimbursements",
        icon: HandCoins,
      },
      {
        to: "/operations/dispatch",
        label: "Dispatch Record",
        icon: PackageCheck,
      },
      { to: "/operations/refunds", label: "Refunds", icon: HandCoins },
      {
        to: "/operations/reports",
        label: "Ops Reports",
        icon: BarChart3,
        roles: ["admin", "management"],
      },
    ],
  },
  {
    label: "Service Desk",
    icon: LifeBuoy,
    items: [
      { to: "/tickets", label: "Dashboard", icon: LayoutDashboard },
      { to: "/tickets/all", label: "Tickets", icon: Ticket },
      { to: "/tickets/mine", label: "My Tickets", icon: Inbox },
      { to: "/tickets/team", label: "Team Tickets", icon: UsersRound },
      {
        to: "/tickets/sla",
        label: "SLA",
        icon: CalendarClock,
        roles: ["admin", "management", "team_lead"],
      },
      { to: "/tickets/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {
    label: "Master Data",
    icon: Database,
    roles: ["admin"],
    expandable: true,
    items: [
      { to: "/master?tab=companies", label: "Insurance Companies", icon: Building2 },
      { to: "/master?tab=commissions", label: "Commission Settings", icon: DollarSign },
      { to: "/master?tab=products", label: "Products", icon: Database },
    ],
  },
  {
    label: "Settings",
    icon: Settings2,
    roles: ["admin"],
    items: [{ to: "/settings", label: "Settings", icon: Settings2 }],
  },
];

interface NextAppShellProps {
  children: ReactNode;
  session: {
    fullName: string;
    email: string;
    role: UserRole;
  };
}

export function NextAppShell({ children, session }: NextAppShellProps) {
  const { signOut } = useClerk();
  const { theme, toggle } = useTheme();
  const pathname = usePathname() ?? "/dashboard";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-md bg-sidebar-primary-foreground grid place-items-center overflow-hidden">
              <img
                src={typeof insureSLogo === "string" ? insureSLogo : insureSLogo.src}
                alt="Insurekar"
                className="w-9 h-auto"
              />
            </div>
            <div>
              <div className="font-semibold leading-tight">Insurekar</div>
              <div className="text-xs text-sidebar-foreground/60">
                CRM &amp; ERP
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-1 overflow-y-auto">
          {groups.map((g) => {
            if (g.roles && !g.roles.includes(session.role)) return null;
            const visibleItems = g.items.filter(
              (i) => !i.roles || i.roles.includes(session.role),
            );
            if (visibleItems.length === 0) return null;

            if (visibleItems.length === 1 && !g.expandable) {
              const item = visibleItems[0];
              const active =
                pathname === item.to || pathname.startsWith(item.to + "/");
              const Icon = item.icon;
              return (
                <Link
                  key={g.label}
                  href={item.to}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <NavSection
                key={g.label}
                group={{ ...g, items: visibleItems }}
                pathname={pathname}
              />
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border space-y-2">
          <div className="px-2 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">
                {session.fullName || session.email}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-sidebar-foreground/60">
                {session.role.replace("_", " ")}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggle}
              title="Toggle theme"
              className="text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent/60 h-7 w-7"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => signOut({ redirectUrl: "/sign-in" })}
            className="w-full justify-start text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent/60"
          >
            <LogOut className="w-4 h-4 mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-border bg-card/60 backdrop-blur px-6 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            Insurekar Brokerage Management System
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{session.email}</span>
          </div>
        </header>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

function NavSection({
  group,
  pathname,
}: {
  group: NavGroup;
  pathname: string;
}) {
  const hasActive = group.items.some(
    (i) =>
      pathname === i.to.split("?")[0] ||
      pathname.startsWith(i.to.split("?")[0] + "/"),
  );
  const [open, setOpen] = useState(hasActive);
  const Icon = group.icon;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-md text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground transition-colors"
      >
        <span className="flex items-center gap-3">
          <Icon className="w-4 h-4 shrink-0" />
          <span>{group.label}</span>
        </span>
        {group.expandable ? (
          open ? (
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          ) : (
            <Plus className="w-3.5 h-3.5 opacity-60" />
          )
        ) : open ? (
          <ChevronDown className="w-3.5 h-3.5 opacity-60" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
        )}
      </button>
      {open && (
        <div className="mt-0.5 ml-4 pl-3 border-l border-sidebar-border/70 space-y-0.5">
          {group.items.map((item) => {
            const basePath = item.to.split("?")[0];
            const active =
              pathname === basePath || pathname.startsWith(basePath + "/");
            const ItemIcon = item.icon;
            return (
              <Link
                key={`${item.to}-${item.label}`}
                href={item.to}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
                )}
              >
                <ItemIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
