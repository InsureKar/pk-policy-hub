import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Briefcase, Users, Building2, UsersRound, Settings2, Database, LogOut,
  Shield, RefreshCw, BarChart3, KanbanSquare, DollarSign, UserCog, ChevronDown,
  ChevronRight, Sun, Moon, Plus, Inbox, Target, UserSearch, Wallet, Receipt, FileText, CreditCard, CalendarClock,
  Wallet2, Landmark, TrendingUp, Award, HandCoins, ReceiptText, LifeBuoy, Ticket, FileSearch, PackageCheck, Boxes,
} from "lucide-react";

import { useAuth, type AppRole, type AppModule } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { useState, type ReactNode } from "react";
import insureSLogo from "@/assets/logo.png";
import { History } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AppRole[];
  module?: AppModule;
  perm?: string;
  search?: Record<string, string>;
};

type NavGroup = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
  roles?: AppRole[];
  module?: AppModule;
  perm?: string;
  expandable?: boolean; // "+" style
};

const groups: NavGroup[] = [
  {
    label: "Dashboard", icon: LayoutDashboard, module: "dashboard",
    items: [{ to: "/dashboard", label: "Overview", icon: LayoutDashboard, perm: "dashboard.access" }],
  },
  {
    label: "Analytics", icon: BarChart3, module: "reports",
    items: [{ to: "/analytics", label: "Analytics", icon: BarChart3, perm: "reports.analytics" }],
  },
  {
    label: "Sales", icon: Briefcase, module: "deals",
    items: [
      { to: "/deals", label: "Deals", icon: Briefcase, perm: "deals.view" },
      { to: "/deals/new", label: "New Deal", icon: Plus, perm: "deals.add" },
      { to: "/pipeline", label: "Pipeline", icon: KanbanSquare, perm: "deals.pipeline" },
      { to: "/clients", label: "Clients", icon: Building2, module: "clients", perm: "clients.list" },
      { to: "/leads/referrals", label: "Referral Leads", icon: Inbox },
      { to: "/leads/unassigned", label: "Unassigned Leads", icon: Inbox, module: "leads", roles: ["admin"], perm: "leads.unassigned" },
      { to: "/tasks", label: "Tasks", icon: CalendarClock, perm: "deals.tasks" },
    ],
  },
  {
    label: "Operations", icon: RefreshCw, module: "renewals",
    items: [
      { to: "/renewals", label: "Renewals", icon: RefreshCw, perm: "deals.renewals" },
      { to: "/income", label: "Income", icon: DollarSign, roles: ["admin", "management"], perm: "reports.income" },
    ],
  },
  {
    label: "Admin", icon: UserCog, roles: ["admin", "management"], module: "admin",
    items: [
      { to: "/teams", label: "Teams", icon: UsersRound, roles: ["admin", "management"], perm: "admin.teams" },
      { to: "/users", label: "User Management", icon: Users, roles: ["admin"], perm: "admin.users_roles" },
      { to: "/assets", label: "Assets", icon: Boxes, roles: ["admin", "management"], perm: "admin.assets" },
      { to: "/permissions", label: "Access & Permissions", icon: Shield, roles: ["admin", "management"], perm: "admin.permissions" },
      { to: "/review", label: "Review User", icon: UserSearch, roles: ["admin", "management"], perm: "admin.review" },
      { to: "/targets", label: "Monthly Targets", icon: Target, roles: ["admin", "management"], perm: "admin.targets" },
      { to: "/activity", label: "Activity Log", icon: History, roles: ["admin", "management"], perm: "admin.activity" },
    ],
  },
  {
    label: "Accounts", icon: Wallet, module: "accounts", roles: ["admin", "management", "team_lead", "do"],
    items: [
      { to: "/accounts", label: "Dashboard", icon: LayoutDashboard, perm: "accounts.dashboard" },
      { to: "/accounts/receivables", label: "Receivables", icon: Receipt, perm: "accounts.receivables" },
      { to: "/accounts/payables", label: "Payables", icon: Wallet, roles: ["admin", "management"], perm: "accounts.payables" },
      { to: "/accounts/sales", label: "Sales", icon: TrendingUp, roles: ["admin", "management"], perm: "accounts.sales" },
      { to: "/accounts/tax", label: "Tax", icon: Landmark, roles: ["admin", "management"], perm: "accounts.taxes" },
      { to: "/accounts/b2b", label: "B2B Commission", icon: HandCoins, roles: ["admin", "management"], perm: "accounts.b2b" },
      { to: "/accounts/installments", label: "Installments", icon: CalendarClock, perm: "accounts.installments" },
      { to: "/accounts/invoices", label: "Invoices", icon: FileText, perm: "operations.invoice_issue" },
      { to: "/accounts/payments", label: "Payments", icon: CreditCard, perm: "operations.payments" },
      { to: "/accounts/reports", label: "Finance Reports", icon: BarChart3, roles: ["admin", "management", "team_lead"], perm: "reports.finance" },
    ],
  },
  {
    label: "Operations", icon: Landmark, module: "operations", roles: ["admin", "management", "team_lead", "do"],
    items: [
      { to: "/operations", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "management"], perm: "operations.dashboard" },
      { to: "/operations/underwriting", label: "Underwriting", icon: FileSearch, perm: "operations.underwriting" },
      { to: "/operations/payroll", label: "Payroll", icon: Wallet2, roles: ["admin", "management"], perm: "admin.payroll" },
      { to: "/operations/commissions", label: "Commissions", icon: HandCoins, roles: ["admin", "management"], perm: "operations.commissions" },
      { to: "/operations/performance", label: "Employee Performance", icon: Award, roles: ["admin", "management"], perm: "operations.performance" },
      { to: "/operations/expenses", label: "Expenses", icon: ReceiptText, roles: ["admin", "management"], perm: "operations.expenses" },
      { to: "/operations/reimbursements", label: "Reimbursements", icon: HandCoins, perm: "operations.reimbursements" },
      { to: "/operations/dispatch", label: "Dispatch Record", icon: PackageCheck, perm: "operations.dispatch" },
      { to: "/operations/refunds", label: "Refunds", icon: HandCoins, perm: "refunds.view" },
      { to: "/operations/reports", label: "Ops Reports", icon: BarChart3, roles: ["admin", "management"], perm: "reports.operations" },
    ],
  },
  {
    label: "Service Desk", icon: LifeBuoy, perm: "operations.tickets",
    items: [
      { to: "/tickets", label: "Dashboard", icon: LayoutDashboard },
      { to: "/tickets/all", label: "Tickets", icon: Ticket },
      { to: "/tickets/mine", label: "My Tickets", icon: Inbox },
      { to: "/tickets/team", label: "Team Tickets", icon: UsersRound },
      { to: "/tickets/sla", label: "SLA", icon: CalendarClock, roles: ["admin", "management", "team_lead"] },
      { to: "/tickets/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {

    label: "Master Data", icon: Database, module: "admin", roles: ["admin"], expandable: true,
    items: [
      { to: "/master", label: "Insurance Companies", icon: Building2, roles: ["admin"], search: { tab: "companies" }, perm: "admin.master" },
      { to: "/master", label: "Commission Settings", icon: DollarSign, roles: ["admin"], search: { tab: "commissions" }, perm: "admin.master" },
      { to: "/master", label: "Products", icon: Database, roles: ["admin"], search: { tab: "products" }, perm: "admin.master" },
    ],
  },
  {
    label: "Settings", icon: Settings2, module: "settings",
    items: [{ to: "/settings", label: "Settings", icon: Settings2, perm: "admin.settings" }],
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, roles, signOut, hasRole, can, allow, access } = useAuth();
  const { theme, toggle } = useTheme();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const primaryRole = roles[0] ?? "do";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-md bg-sidebar-primary-foreground grid place-items-center overflow-hidden">
              <img src={insureSLogo} alt="Insurekar" className="w-9 h-auto" />
            </div>
            <div>
              <div className="font-semibold leading-tight">Insurekar</div>
              <div className="text-xs text-sidebar-foreground/60">CRM &amp; ERP</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-2 py-3 space-y-1 overflow-y-auto">
          {groups.map((g) => {
            // An explicitly granted screen permission always shows that screen.
            const granted = (k?: string) => !!k && !!access[k] && access[k] !== "none";
            const groupOk = (!g.roles || hasRole(g.roles)) && (!g.module || can(g.module)) && (!g.perm || allow(g.perm));
            const visibleItems = g.items.filter(i => {
              if (i.perm && access[i.perm] === "none") return false;
              if (granted(i.perm)) return true;
              return groupOk && (!i.roles || hasRole(i.roles)) && (!i.module || can(i.module)) && (!i.perm || allow(i.perm));
            });
            if (visibleItems.length === 0) return null;
            // Single-item groups render flat (no collapsible header)
            if (visibleItems.length === 1 && !g.expandable) {
              const item = visibleItems[0];
              const active = pathname === item.to || pathname.startsWith(item.to + "/");
              const Icon = item.icon;
              return (
                <Link key={g.label} to={item.to as string}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )}>
                  <Icon className="w-4 h-4"/> {item.label}
                </Link>
              );
            }
            return <NavGroupBlock key={g.label} group={g} items={visibleItems} pathname={pathname} defaultOpen={visibleItems.some(i => pathname.startsWith(i.to.split("?")[0]))} />;
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="w-9 h-9 rounded-full bg-sidebar-accent grid place-items-center text-sm font-semibold">
              {(profile?.full_name || profile?.email || "U").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm truncate">{profile?.full_name || profile?.email}</div>
              <div className="text-[11px] text-sidebar-foreground/60 flex items-center gap-1">
                <Shield className="w-3 h-3" /> {roleLabel(primaryRole)}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={toggle} variant="secondary" size="sm" className="flex-1" title="Toggle theme">
              {theme === "dark" ? <Sun className="w-4 h-4"/> : <Moon className="w-4 h-4"/>}
            </Button>
            <Button onClick={signOut} variant="secondary" size="sm" className="flex-1">
              <LogOut className="w-4 h-4 mr-1" /> Sign out
            </Button>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0 relative">
        <div className="absolute top-3 right-4 z-30"><NotificationBell /></div>
        {children}
      </main>
    </div>
  );
}

function NavGroupBlock({ group, items, pathname, defaultOpen }: { group: NavGroup; items: NavItem[]; pathname: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const Icon = group.icon;
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs uppercase tracking-wide text-sidebar-foreground/60 hover:text-sidebar-foreground"
      >
        <span className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5" /> {group.label}
        </span>
        {group.expandable
          ? (open ? <ChevronDown className="w-3.5 h-3.5"/> : <Plus className="w-3.5 h-3.5"/>)
          : (open ? <ChevronDown className="w-3.5 h-3.5"/> : <ChevronRight className="w-3.5 h-3.5"/>)}
      </button>
      {open && (
        <div className="mt-0.5 space-y-0.5 pl-2">
          {items.map((item) => {
            const base = item.to;
            const active = pathname === base || pathname.startsWith(base + "/");
            const ItemIcon = item.icon;
            return (
              <Link key={item.label} to={item.to as string} search={item.search as any}
                className={cn(
                  "flex items-center gap-3 px-3 py-1.5 rounded-md text-sm transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}>
                <ItemIcon className="w-4 h-4"/> {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function roleLabel(r: AppRole) {
  return r === "admin" ? "Super Admin" : r === "team_lead" ? "Team Lead" : r === "do" ? "Development Officer" : "Management";
}
