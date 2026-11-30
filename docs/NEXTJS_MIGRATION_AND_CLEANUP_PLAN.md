# Insurekar BMS — Next.js 15 Enterprise Conversion & Cleanup Blueprint

> **Executive Summary:** This document outlines the complete architectural rationale, migration path, and cleanup strategy to transform the current Lovable / TanStack Start prototype into a production-grade, high-volume **Next.js 15 (App Router) + Drizzle ORM + Clerk Auth + PostgreSQL** system.

---

## 1. Deep Technical Comparison: Next.js 15 vs. TanStack Start for an Insurance BMS

An Insurance Brokerage Management System (BMS) is not a simple marketing website or generic dashboard; it is a **mission-critical financial ledger, compliance record, and high-volume transaction processing engine**. Below is an in-depth breakdown of why Next.js 15 (App Router) is structurally superior to TanStack Start for this specific platform.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   ARCHITECTURAL COMPARISON MATRIX                     │
├─────────────────────────┬──────────────────────┬───────────────────────┤
│ Dimension               │ TanStack Start       │ Next.js 15 App Router │
│                         │ (Current State)      │ (Target State)        │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Framework Lifecycle     │ Alpha / Beta         │ Enterprise Production │
│ Authentication Layer    │ Supabase GoTrue Auth │ Clerk Enterprise Auth │
│ Data Fetching Model     │ Client PostgREST SDK │ React Server Comp.    │
│ Client Memory Footprint │ Heavy JSON hydration │ Lightweight HTML/RSC  │
│ Mutation Execution      │ Client + createServer│ Server Actions        │
│ Database Schema Layer   │ Raw SQL files only   │ Typed Drizzle ORM     │
│ Secrets & Service Role  │ High leakage risk    │ Server-only isolation │
│ Large File Streaming    │ In-browser (hangs)   │ Server stream buffers │
│ Hiring & Ecosystem      │ Niche / Experimental │ Global standard       │
└─────────────────────────┴──────────────────────┴───────────────────────┘
```

### 1.1 Production Maturity & Framework Stability (Alpha/Beta vs. Battle-Tested)
* **The Reality of TanStack Start Today:**
  * TanStack Start is in active **Alpha/Beta** (running `@tanstack/react-start: 1.168.60` alongside `nitro: 3.0.260603-beta`).
  * Framework APIs are actively shifting. During standard build execution, deprecation warnings appear (e.g., `createServerFn().inputValidator()` deprecated in favor of `validator()`).
  * Minor version updates frequently alter routing contracts, Vite plugins, and SSR hydration semantics.
* **Why Next.js is Essential for Insurance:**
  * Next.js 14 and 15 are battle-tested in Fortune 500 banks, healthcare institutions, and enterprise fintech platforms handling millions of daily transactions.
  * In an insurance brokerage handling premium collections, commission disbursements, and policy schedules, framework stability is a non-negotiable requirement.

### 1.2 Data Volume & The Client-Side Waterfall Problem
* **How TanStack Start Operates in This Codebase:**
  * Almost every screen fetches data **directly in the user's browser** via the Supabase client (`supabase.from('deals').select(...)`) inside `useEffect` or client hooks.
  * For 20 test deals, performance is acceptable. But at enterprise scale:
    * **10,000+ client profiles & contacts**
    * **50,000+ policies & endorsements**
    * **100,000+ installment rows & ledger entries**
  * The browser must download multi-megabyte JSON payloads, parse them in JavaScript memory, and execute sorting, filtering, and rollups on the end-user's device. On an agent's or broker's laptop in the field, this causes noticeable UI lag, tab freezes, and high battery consumption.
* **How Next.js Solves This (React Server Components - RSC):**
  * **Zero Client Waterfall:** Server Components run directly on the server next to the PostgreSQL database (connected via connection pooling).
  * Heavy joins (linking Clients $\rightarrow$ Deals $\rightarrow$ Installments $\rightarrow$ Invoices $\rightarrow$ Insurance Companies) execute in sub-millisecond database queries.
  * The browser receives **pre-rendered, lightweight HTML streams** with zero hydration overhead for static UI elements. Raw multi-megabyte JSON datasets never enter client memory.

### 1.3 Financial Ledger Integrity & Transaction Isolation
An insurance BMS is fundamentally an accounting system:
1. Deal submissions must be strictly **idempotent** (preventing accidental duplicate policies).
2. Installment collections must strictly obey **FIFO (First-In, First-Out)** reconciliation rules.
3. Commissions exceeding 45% must trigger auditable approval workflows.
4. Cancellations and refunds must atomically update the accounts ledger and receivables.

| Security & Mutation Dimension | Current TanStack Start Pattern | Next.js Server Actions Pattern |
| :--- | :--- | :--- |
| **Mutation Channel** | Client calls mixed with experimental `createServerFn` | Dedicated **Server Actions** (`"use server"`) |
| **Validation Layer** | Client-heavy Zod parsing that can be bypassed | Strict server boundary: invalid payloads never hit database triggers |
| **Cache Synchronization** | Manual query key invalidation with frequent stale-balance bugs | Automated `revalidatePath('/accounts/receivables')` ensures zero stale cache |
| **Secrets Isolation** | Service role key accidentally bundlable into client chunks | `server-only` package physically prevents server credentials from reaching client bundles |

### 1.4 High-Volume Document & Spreadsheet Streaming (Excel / PDF)
* **Current TanStack Start Approach:**
  * When exporting registers or reports, the browser downloads the entire `xlsx` library (~300KB) and builds the workbook in the browser thread. For registers with 5,000+ rows, the browser tab hangs.
* **Next.js Approach (Streaming Route Handlers):**
  * Dedicated streaming endpoints (`app/api/export/deals/route.ts`) stream database cursor rows directly into an HTTP response stream with `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
  * The file downloads instantaneously with virtually zero RAM consumption on either client or server.

### 1.5 TypeScript Schema Visibility with Drizzle ORM
* **Current Issue:**
  * The file `drizzle/schema.ts` is intentionally an empty placeholder in Lovable. The data model is scattered across 58 raw SQL migration files in `supabase/migrations/` and a 131KB auto-generated TypeScript file.
* **Next.js + Drizzle Solution:**
  * Clean, human-readable TypeScript schema definitions in `src/db/schema/*.ts`.
  * Every table, column type, enum, constraint, and foreign-key relation is explicitly declared, providing autocomplete, compile-time safety, and self-documenting data architecture.

---

## 2. Clerk Authentication Architecture & RBAC (Headless / Free Tier)

Replacing Supabase Auth with **Clerk (`@clerk/nextjs`)** provides enterprise-grade identity, session management, and role-based access control (RBAC). 

> [!IMPORTANT]
> **Zero UI Change & Free Tier Headless Model:**
> - **Zero Cost (Free Tier):** Clerk provides up to **10,000 Monthly Active Users (MAUs)** with full API, session management, and webhook capabilities at **$0/month** without purchasing enterprise tiers.
> - **No Clerk-Hosted Pages / No Modals:** The application does **NOT** use Clerk's hosted sign-in portals or default pre-built components.
> - **100% Preserved Brand UI (Headless API):** The login interface uses Clerk's **Custom Flow / Headless Client API (`useSignIn`)** running silently in the background behind our **exact existing split-screen UI layout** (preserving the left brand panel with "InsureBroker", feature badges, and right-hand credential inputs).

```
┌────────────────────────────────────────────────────────┐
│             Clerk Headless Auth Engine                 │
├────────────────────────────────────────────────────────┤
│  • Custom Login UI (100% Preserved existing design)    │
│  • Clerk Client SDK `useSignIn().signIn.create()`      │
│  • Edge Middleware Protection (clerkMiddleware)        │
│  • Enterprise RBAC via publicMetadata (admin/mgmt/do)  │
│  • Automatic Session Expiry & Inactivity Timeout       │
│  • Svix Webhook Sync -> PostgreSQL `profiles` table    │
└──────────────────────────┬─────────────────────────────┘
                           │
             Webhook Sync (Svix HMAC)
                           ▼
┌────────────────────────────────────────────────────────┐
│            PostgreSQL Database (Drizzle ORM)           │
│  `profiles.clerk_user_id` <--> `user_roles.role`       │
└────────────────────────────────────────────────────────┘
```

### 2.0 Pixel-Identical Custom Login Component (`src/app/(auth)/sign-in/page.tsx`)
The sign-in screen faithfully preserves the exact visual presentation from the current prototype (`src/routes/auth.tsx`), powered entirely by Clerk's Headless API:

```tsx
"use client";

import { useSignIn } from "@clerk/nextjs";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export default function SignInPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);

    try {
      const result = await signIn.create({
        identifier: email,
        password: password,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        router.push("/dashboard");
      } else {
        toast.error("Additional verification required. Please contact administrator.");
      }
    } catch (err: any) {
      toast.error(err.errors?.[0]?.longMessage || "Invalid email or password");
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);

    try {
      await signIn.create({
        strategy: "reset_password_email_code",
        identifier: email,
      });
      toast.success("Password reset code sent. Please check your inbox.");
      setMode("signin");
    } catch (err: any) {
      toast.error(err.errors?.[0]?.longMessage || "Unable to send reset code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Brand Panel — 100% Preserved Design */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-md bg-sidebar-primary text-sidebar-primary-foreground grid place-items-center font-bold">IB</div>
          <div className="font-semibold text-lg">InsureBroker</div>
        </div>
        <div>
          <h2 className="text-3xl font-semibold leading-tight">Insurance brokerage,<br/>built for Pakistan.</h2>
          <p className="mt-4 text-sidebar-foreground/70 max-w-md">
            Clients, deals, pipeline, renewals, documents, income — one platform for your entire team.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3 text-sm">
            {["Pipeline","Commissions","Renewals","Documents","Income","Analytics"].map((t) => (
              <div key={t} className="rounded-md bg-sidebar-accent/60 px-3 py-2 text-sidebar-accent-foreground">{t}</div>
            ))}
          </div>
        </div>
        <div className="text-xs text-sidebar-foreground/60 flex items-center gap-2">
          <Shield className="w-3.5 h-3.5"/> Role-based access · Encrypted at rest · Admin-provisioned accounts
        </div>
      </div>

      {/* Right Form Panel — 100% Preserved Design with Headless Clerk API */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          {mode === "signin" ? (
            <>
              <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
              <p className="text-sm text-muted-foreground mt-1">Use the credentials provided by your administrator.</p>
              <form onSubmit={handleSignIn} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"/>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button type="button" onClick={() => setMode("forgot")} className="text-xs text-primary hover:underline">Forgot password?</button>
                  </div>
                  <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"/>
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <button onClick={() => setMode("signin")} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-4">
                <ArrowLeft className="w-3.5 h-3.5"/> Back to sign in
              </button>
              <h1 className="text-2xl font-semibold tracking-tight">Reset password</h1>
              <p className="text-sm text-muted-foreground mt-1">Enter your work email and we'll send a recovery link.</p>
              <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Work email</Label>
                  <Input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"/>
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Sending..." : "Send reset link"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
```

### 2.1 Role-Based Access Control (RBAC) Specification & Governance Matrix

The BMS enforces a strict 4-tier hierarchical access model:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        HIERARCHICAL ROLE PYRAMID                       │
├────────────────────────────────────────────────────────────────────────┤
│  1. Admin (Super Admin)                                                │
│     └─ Full master control: users, teams, companies, stages, sources   │
│  2. Management (Executive Oversight)                                   │
│     └─ Enterprise analytics, reporting, deals; CANNOT delete master    │
│  3. Team Lead (Sales Supervisor)                                       │
│     └─ Scoped strictly to own team; manages DOs, views team deals/KPIs │
│  4. DO (Development Officer / Sales Agent)                             │
│     └─ Scoped strictly to personal clients, deals, stages & documents  │
└────────────────────────────────────────────────────────────────────────┘
```

#### Detailed Role Permission Matrix

| Capability / Entity | 1. Admin | 2. Management | 3. Team Lead | 4. DO (Sales Agent) |
| :--- | :---: | :---: | :---: | :---: |
| **User & Team Management** | Full (CRUD) | View Only | View Team Members | None |
| **Master Data: Insurance Companies** | Full (CRUD) | View Only *(No Delete)* | View Active Only | View Active Only |
| **Master Data: Insurance Types** | Full (CRUD) | View Only *(No Delete)* | View Active Only | View Active Only |
| **Master Data: Deal Stages** | Full (CRUD) | View Only *(No Delete)* | View Active Only | View Active Only |
| **Master Data: Lead Sources** | Full (CRUD) | View Only *(No Delete)* | View Active Only | View Active Only |
| **Global Dashboards & Income Analytics** | Full Access | Full Access | Scoped to Team | Scoped to Self |
| **Financial Reports & Excel Export** | Full Access | Full Access | Team Deals Only | Own Deals Only |
| **Client Profiles & Contacts** | Full Access | View All | View Team Clients | Create / View Own Only |
| **Deal Creation & Stage Updates** | Full Access | View All | Team Deals (View/Edit) | Create & Update Own Deals |
| **Document Uploads** | Full Access | View All | Team Documents | Own Deal Documents |
| **Manage DO Assignments** | Global | Global | Under Own Team Only | None |
| **Referral Leads: Bulk Upload** | Full Access | Full Access | None | None |
| **Referral Leads: Partner Filter & Assign to TL** | Full Access | Full Access | None | None |
| **Referral Leads: Assign to Under-DOs** | Full Access | Full Access | Own Team DOs Only | View Assigned Leads Only |

#### Clerk Metadata Schema & Assertions
Roles and organizational scopes are stored directly in Clerk's `publicMetadata`:
```json
{
  "role": "team_lead", // "admin" | "management" | "team_lead" | "do"
  "team_id": "00000000-0000-0000-0000-000000000001",
  "is_locked": false
}
```

In Next.js Server Components, Server Actions, and Route Handlers, role guards enforce these invariants at the execution boundary:
```typescript
import { auth } from "@clerk/nextjs/server";

export type UserRole = "admin" | "management" | "team_lead" | "do";

export async function assertAuthenticated() {
  const { sessionClaims, userId } = await auth();
  if (!userId || !sessionClaims) {
    throw new Error("Unauthorized: Authentication required");
  }
  return {
    userId,
    role: (sessionClaims.metadata?.role as UserRole) ?? "do",
    teamId: sessionClaims.metadata?.team_id as string | undefined,
  };
}

/** Enforce Admin-only access (master data deletion, user provisioning) */
export async function assertAdmin() {
  const session = await assertAuthenticated();
  if (session.role !== "admin") {
    throw new Error("Forbidden: Super Admin access required");
  }
  return session;
}

/** Enforce Master Data deletion rule: Management CANNOT delete master data */
export async function assertCanDeleteMasterData() {
  const session = await assertAuthenticated();
  if (session.role !== "admin") {
    throw new Error("Forbidden: Only Super Admins may delete master data (insurance companies, types, stages, sources).");
  }
  return session;
}

/** Enforce Team Lead / Supervisory access (scoped to own team) */
export async function assertTeamLeadOrAbove(targetTeamId?: string) {
  const session = await assertAuthenticated();
  if (session.role === "admin" || session.role === "management") {
    return session;
  }
  if (session.role === "team_lead") {
    if (targetTeamId && session.teamId !== targetTeamId) {
      throw new Error("Forbidden: Team Leads may only access data for their assigned team");
    }
    return session;
  }
  throw new Error("Forbidden: Supervisory access required");
}
```

### 2.2 Edge Protection via Next.js Middleware
```typescript
// src/middleware.ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
]);

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);
const isManagementRoute = createRouteMatcher(["/operations/reports(.*)", "/operations/performance(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
  const { sessionClaims } = await auth();
  const role = sessionClaims?.metadata?.role;

  if (isAdminRoute(req) && role !== "admin") {
    return new Response("Forbidden: Admin access required", { status: 403 });
  }

  if (isManagementRoute(req) && role !== "admin" && role !== "management") {
    return new Response("Forbidden: Management or Admin access required", { status: 403 });
  }
});

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
```

### 2.3 Closing Clerk-to-Drizzle Security & Sync Traps
* **Mandatory Scoped DAL & Data Visibility:** In Drizzle queries, never fetch raw data without passing the viewer's `VisibilityScope`:
  - **Admin / Management:** Accesses all records (`scope.all = true`).
  - **Team Lead:** Scoped queries dynamically inject `WHERE team_id = :teamId OR team_lead_id = :userId`.
  - **DO:** Scoped queries dynamically inject `WHERE (assigned_do_id = :userId OR created_by = :userId)`.
* **Management Master Data Protection:** Hardcoded policy in database and server action layers prevents `DELETE` operations on `insurance_companies`, `insurance_types`, `deal_stages`, and `lead_sources` if the actor's role is `management`.
* **Never Trust Stale JWT Claims for High-Risk Actions:** Clerk `sessionClaims.metadata.role` can remain cached up to 60 seconds. Use JWT claims for UI routing, but verify `role` and `is_locked` directly against PostgreSQL before executing admin, refund, or approval Server Actions.
* **Defense-in-Depth Beyond `middleware.ts`:** Never treat middleware as the sole auth boundary. Enforce explicit `assertRole()` checks at the entry of every Server Component loader, Server Action, and Route Handler.
* **JIT Upsert for Svix Webhook Race Conditions:** A newly created user can land on `/dashboard` milliseconds before the async Svix webhook inserts their `profiles` row. Pair the webhook with a **Just-in-Time (JIT) idempotent upsert** in the auth helper on first authenticated request.

### 2.4 Flexible Custom Roles, Default-Deny Permissions & Leak-Free Analytics
To replace the rigid 4-value `app_role` enum and eliminate permission leaks observed in production:
* **Dynamic Custom Roles (`roles` + `role_permissions`):** Move beyond 4 fixed roles (`admin`, `management`, `team_lead`, `do`) to a `roles` table (`id`, `slug`, `name`, `data_scope: 'own' | 'team' | 'all'`, `is_system`) and `role_permissions` (`role_id`, `perm_key`, `level`), while preserving per-user overrides (`user_permissions`) and `permission_audit_log`. Real designations (*AVP*, *Head of Ops*, *Regional Sales Manager*, *Corporate Business Manager*, *Assistant Operations*, *Social Media Manager*) each get exact permissions without SQL enum migrations.
* **Remove Legacy `Module Access` Fallback (Default-Deny):** Deprecate `user_module_permissions`. If a permission key is not explicitly granted (`none` by default), access is **blocked** in both the UI and Server Actions/DAL—so toggling off a screen permission can never leak through a coarse module fallback.
* **Enforce `teams.lead_id` Integrity:** Automatically sync `teams.lead_id` whenever a Team Lead is assigned to a team, preventing orphaned team leads from breaking team-scoped queries.
* **Server-Aggregated Analytics & Reports:** Never fetch all `deals` and `policies` to the browser and filter in JavaScript (`_app.analytics.tsx`). Run analytics as React Server Components using PostgreSQL aggregations (`SUM`, `COUNT`, `GROUP BY`) *after* applying `WHERE team_id IN (...)` on the server, so zero out-of-scope records ever leave the database.

### 2.5 Zero-Loss Production User Migration & Invite-Only Onboarding
* **Authoritative Production Environment:** `https://crm.insurekar.pk/` (hosted on Vercel) points to the live production Supabase database (19+ active users, 2 months of live data), which is separate from the outdated Lovable Cloud staging database (`pk-policy-hub.lovable.app`). Always export and migrate from the **Vercel production Supabase project**.
* **Preserve `profiles.id` (UUID) Forever:** 40+ foreign keys across `deals`, `clients`, `invoices`, `commissions`, `payroll`, `teams`, and `documents` reference `profiles.id` (`uuid`). Never replace `profiles.id` with a Clerk string ID; instead add `clerk_user_id TEXT UNIQUE` on `public.profiles`.
* **No Re-Signup for Existing Staff:** Bulk-import existing production users into Clerk via `clerkClient.users.createUser` with `externalId: profile.id` and their role/team metadata (and `passwordHasher: "bcrypt"` if exporting hashes from `auth.users`), storing the returned `clerk_user_id` on `profiles`.
* **Invite-Only Onboarding for New Staff:** Disable public `/sign-up` in Clerk. In `/admin/users`, replace manual password entry with `clerkClient.invitations.createInvitation({ emailAddress, publicMetadata })` so new hires set their own password and optional 2FA.

---

## 3. Recommended Core Services to Strengthen Brokerage Calculations

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    CORE BROKERAGE CALCULATION STACK                          │
├─────────────────────┬────────────────────────────────┬───────────────────────┤
│ Capability          │ Recommended Service / Library  │ Business Value        │
├─────────────────────┼────────────────────────────────┼───────────────────────┤
│ Financial Precision │ Decimal.js / Dinero.js         │ Zero IEEE float errors│
│ Background Jobs     │ Trigger.dev / Inngest          │ Month-end calculations│
│ Document PDF Engine │ @react-pdf/renderer            │ Debit Notes & Invoices│
│ Audit & Compliance  │ Axiom / Better Stack           │ Regulatory audit trail│
└─────────────────────┴────────────────────────────────┴───────────────────────┘
```

### 3.1 Arbitrary-Precision Financial Math (`Decimal.js` / `Dinero.js`)
* **Problem:** Native JavaScript numbers use binary floating-point (`IEEE 754`). Calculations like `0.1 + 0.2 = 0.30000000000000004` cause fractional rounding discrepancies across thousands of installment splits, causing ledger imbalances during bank audits.
* **Solution:**
  - Integrate `decimal.js` inside Drizzle ORM services and `src/lib/calc.ts` for prorated cancellations and multi-tier commission splits.
  - **Deterministic Remainder Allocation:** Use the **Largest Remainder Method** (or assign residual paisa to the final installment/house share) so split sums always equal the exact parent total. *(Existing `NUMERIC` column types are kept intact during migration to avoid breaking existing views, generated columns, and RPCs.)*
  - **Effective-Dated Tax & Commission Rules:** Move hardcoded rates (`17%` WHT, `9%` marketing tax, `45%` approval threshold) into effective-dated config tables (`effective_from`, `effective_to`, `insurer_id`, `line_of_business`) and **snapshot applied rates** onto each deal and invoice at issuance so future fiscal-year changes never alter historical figures.

### 3.2 Async Background Job & Calculation Engine (`Trigger.dev` or `Inngest`)
* **Problem:** Long-running calculations (month-end commission recalculations across 10,000+ policies, daily installment aging sweeps, replaying FIFO payment allocation) time out on standard web requests.
* **Solution:** Step-based background execution with zero timeouts and automatic step retries.

### 3.3 Immutable Persisted Legal PDFs (`@react-pdf/renderer` + Object Storage)
* **Problem:** Browser-side PDF generation freezes client tabs, and generating legal Debit Notes / Tax Invoices dynamically on every download means future template or letterhead edits alter historical documents.
* **Solution:** Keep draft previews rendered on the fly, but **on final issuance**, generate the PDF once via `@react-pdf/renderer`, store it immutably in private object storage (S3/R2) with a **SHA-256 hash and version number**, and serve the archived file on re-download.

---

## 4. API Resilience & Defensive Engineering (Eliminating "API Killers")

To prevent server crashes, cascading request backlogs, data corruption, and information leakage, the Next.js 15 architecture enforces four non-negotiable defensive engineering patterns:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   DEFENSIVE ARCHITECTURE GUARANTEES                    │
├─────────────────────────┬──────────────────────┬───────────────────────┤
│ Common "API Killer"     │ Vulnerability        │ Next.js 15 Solution   │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Raw Database Errors     │ Leaks schema/tables  │ Sanitized error mapper│
│ Stuck External Calls    │ Request pile-up      │ AbortSignal.timeout() │
│ Dirty DB Inputs         │ DB exceptions/crashes│ Strict Zod validation │
│ Fat Controllers         │ Unmaintainable code  │ 4-Tier Layered Arch.  │
└─────────────────────────┴──────────────────────┴───────────────────────┘
```

### 4.1 Sanitized Error Handling (Never Return Raw Database Errors)
* **The Vulnerability in Current Code:**
  - Raw PostgreSQL / PostgREST error messages are directly thrown or surfaced via `toast.error(error.message)` (e.g., `if (error) throw new Error(error.message)` in server functions and client handlers).
  - Exposes internal schema names (`"deals_pkey"`, `current_user_team()`), table column structures, and permission rules to attackers, while providing confusing error strings to users.
* **The Production Solution:**
  - Server Actions catch all database exceptions, log the full raw stack trace to server-side telemetry (e.g., Axiom / Sentry) with an incident reference ID, and return a clean, user-friendly, domain-specific message:
  ```typescript
  export async function safeActionHandler<T>(
    action: () => Promise<T>
  ): Promise<{ data?: T; error?: string }> {
    try {
      const data = await action();
      return { data };
    } catch (err: any) {
      const errorId = crypto.randomUUID();
      console.error(`[Internal Error ${errorId}]:`, err);
      
      // Map known Postgres error codes to friendly messages
      if (err.code === "23505") return { error: "A record with this information already exists." };
      if (err.code === "42501") return { error: "You do not have permission to perform this action." };
      if (err.code === "23503") return { error: "The referenced item (e.g. client, team) no longer exists." };
      
      return { error: `An unexpected error occurred. Please quote Ref: ${errorId.slice(0, 8)} to support.` };
    }
  }
  ```

### 4.2 Enforced Timeouts on All External & Database Calls (Preventing Server Hangs)
* **The Vulnerability in Current Code:**
  - `fetch` calls in Supabase clients have no `signal` or `timeout`.
  - If a downstream service (storage CDN, webhook, payment gateway) hangs or runs slowly, requests pile up in memory, exhausting thread pools and crashing the server runtime.
* **The Production Solution:**
  - Every external network call and database query enforces a strict timeout via `AbortSignal.timeout(ms)`:
  ```typescript
  export async function fetchWithTimeout(
    url: string,
    options: RequestInit = {},
    timeoutMs = 8000
  ) {
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      return await fetch(url, { ...options, signal });
    } catch (err: any) {
      if (err.name === "TimeoutError") {
        throw new Error("Downstream service timed out. Please try again later.");
      }
      throw err;
    }
  }
  ```

### 4.3 Strict Fail-Fast Input Validation with Zod (Never Hit DB with Dirty Data)
* **The Vulnerability in Current Code:**
  - Most routes directly insert raw client state (`supabase.from("clients").insert({ ...payload })` or `as any`), relying only on database constraint failures or triggers.
  - Using `z.number()` for money also introduces IEEE 754 float drift before `Decimal.js` ever runs.
* **The Production Solution:**
  - Zero unvalidated data reaches the database. Validate all currency inputs as **strings** (`z.string().regex(/^\d+(\.\d{1,4})?$/)`) or integer minor units (`BIGINT` paisa/cents) so money never touches a JS `number`:
  ```typescript
  const MoneyStringSchema = z
    .string()
    .regex(/^\d+(\.\d{1,4})?$/, "Invalid currency format")
    .refine((val) => new Decimal(val).gt(0), "Amount must be greater than zero");

  const CreateInvoiceSchema = z.object({
    clientId: z.string().uuid("Invalid client ID"),
    dealId: z.string().uuid("Invalid deal ID"),
    totalAmount: MoneyStringSchema,
    dueDate: z.coerce.date(),
    items: z.array(z.object({
      description: z.string().min(1, "Description required"),
      amount: MoneyStringSchema,
    })).min(1, "At least one line item is required"),
  });
  ```

### 4.4 4-Tier Layered Architecture (Eliminating "God Files" & Fat Controllers)
* **The Vulnerability in Current Code:**
  - Files like `_app.deals.new.tsx` (82 KB) and `_app.deals.$id.tsx` (63 KB) mash UI rendering, state management, direct SQL queries, formulas, and error handling into a single massive file.
* **The Production Solution:**
  - Strict separation of concerns into 4 distinct, maintainable layers:
  ```
  1. Presentation Layer (src/app/ & src/components/)
     └─ Pure UI components, handles visual rendering, forms, and client events.
  2. Action / Controller Layer (src/actions/)
     └─ Mutations only (never use Server Actions for reads/live search; use RSCs or GET Route Handlers).
  3. Domain / Service Layer (src/lib/services/)
     └─ Pure business logic: FIFO payment allocation, commission calculations, tax math.
  4. Data Access Layer (src/db/queries/)
     └─ Drizzle ORM queries, transactions, and database indexing.
  ```

### 4.5 Concurrency, Locking & Transactional Audit Integrity
* **Pessimistic Row Locking (`SELECT ... FOR UPDATE`):** Wrap FIFO allocations, commission payouts, and refunds in `db.transaction()` with `SELECT ... FOR UPDATE` on parent deal/invoice/installment rows so simultaneous clicks cannot double-allocate funds.
* **Optimistic Concurrency Control (`version` column):** Add an integer `version` column to `deals`, `clients`, and `invoices` and enforce `WHERE id = $1 AND version = $2` on updates to prevent silent overwrites.
* **Universal Financial Idempotency:** Extend `UNIQUE idempotency_key` enforcement beyond `create_deal_idempotent()` to receipts, FIFO allocations, refund payouts, debit notes, and commission batches.
* **In-Database Transactional Audit Trail:** Write an append-only `audit_events` row (`actor_id`, `entity_type`, `entity_id`, `before_json`, `after_json`, `reason`, `request_id`) **inside the same PostgreSQL transaction** as every financial or approval mutation so no change can commit without its audit record.

### 4.6 Architectural Fix for Bug #1: Disentangling DO Production vs. Team Lead Supervisory Attribution

#### The Root Cause in Current Architecture:
In the legacy codebase (`PipelineFunnel.tsx`, `_app.dashboard.tsx`, `visibility.ts`), deals are filtered using a conflated boolean clause:
```typescript
// Legacy flawed filter logic
if (d.assigned_do_id !== applied.userId && d.team_lead_id !== applied.userId) return false;
```
Because deals written by a DO store both `assigned_do_id = <DO_ID>` and `team_lead_id = <TL_ID>`, filtering by a Team Lead's user ID inadvertently pulls in **all production generated by their subordinate DOs**, incorrectly displaying it as the Team Lead's personal business. Furthermore, when filtering by DO, supervisory linkages can produce false duplicates or attribution leakage in aggregate reports.

#### The Next.js 15 + Drizzle Resolution Architecture:
1. **Strict Entity Separation in PostgreSQL / Drizzle Schema**:
   - `assigned_do_id (UUID)`: Strictly designates the **Sales Producer / Development Officer** who originated, owned, and closed the policy.
   - `team_id (UUID)` & `team_lead_id (UUID)`: Designates the supervisory reporting branch for organizational rollups and managerial override commissions.
2. **Granular Scoped Data Access Layer (DAL) Query Modes**:
   Instead of a single ambiguous filter, the DAL provides three explicit query scopes:
   ```typescript
   export type ProductionScope = 
     | { type: "do_personal"; doId: string }
     | { type: "team_lead_personal"; teamLeadId: string }
     | { type: "team_subordinate_rollup"; teamLeadId: string; teamId: string }
     | { type: "team_aggregate_total"; teamId: string };

   export function buildProductionFilter(scope: ProductionScope) {
     switch (scope.type) {
       case "do_personal":
         // Returns strictly deals where this DO is the direct sales agent
         return eq(deals.assigned_do_id, scope.doId);

       case "team_lead_personal":
         // Returns deals where the Team Lead personally acted as the originating DO
         return and(
           eq(deals.assigned_do_id, scope.teamLeadId),
           eq(deals.team_lead_id, scope.teamLeadId)
         );

       case "team_subordinate_rollup":
         // Returns deals closed by team members under this TL (excluding TL personal sales)
         return and(
           eq(deals.team_lead_id, scope.teamLeadId),
           ne(deals.assigned_do_id, scope.teamLeadId)
         );

       case "team_aggregate_total":
         // Full branch volume
         return eq(deals.team_id, scope.teamId);
     }
   }
   ```
3. **UI Filter Granularity**:
   On the Dashboard and Pipeline Funnel, the user selector provides clear, distinct options:
   - *"Team Total (All Members)"*
   - *"Team Members Only (DO Production Breakdown)"*
   - *"My Personal Production (Direct Sales as Producer)"*

---

### 4.7 Architectural Fix for Bug #2: Mathematical Reconciliation & Parity Between Won Business & Tagged Premium

#### The Root Cause in Current Architecture:
In the legacy codebase, "Won Business" and "Tagged Business" diverge due to three fundamental flaws:
1. **Divergent Metric Definitions**: In `PipelineFunnel.tsx`, `wonValue` returned `gross_premium` for standard deals, but returned `tagged_premium` for custom installment plans. In `_app.dashboard.tsx`, cards compared Gross Premium directly against Tagged Premium without clarifying the multiplier.
2. **Recognition Date Asynchrony**: Single-payment deals recognized won status on `payment_receive_date` or `created_at`, while installment deals recognized partial won status on individual installment `paid_date`s. Filtering by a date range counted a deal as "Won" in deal-count cards while installment sums were partially recognized in financial cards.
3. **Floating-point & Dynamic Settings Drift**: Tagged Premium depends on `base_percentage` (`13%` default). Historical deals without hard-snapshotted base percentages recalculated dynamically when global settings changed, breaking parity with historical reports.

#### The Next.js 15 + Drizzle Resolution Architecture:
1. **Rigorous Domain Metric Definitions**:
   - **Won Gross Premium**: $\sum \text{gross\_premium}$ of all deals where `deal_stages.is_won = true` (or paid installment gross amounts).
   - **Won Net Premium**: $\sum \text{net\_premium}$ of won policies.
   - **Tagged Premium (Base Brokerage Revenue)**: Defined by invariant law:
     $$\text{Tagged Premium} = \text{Net Premium} \times \left(\frac{\text{snapshot\_base\_percentage}}{100}\right)$$
2. **Immutable Snapshotting at Deal Creation**:
   Every deal record permanently snapshots `snapshot_base_percentage` at the time of creation. Global changes to `app_settings` apply only to future deals, never altering historical tagged premium calculations.
3. **Centralized Calculation Engine (`src/lib/services/financial-metrics.service.ts`)**:
   All cards, funnels, and exports call a single, unified financial engine powered by `Decimal.js`:
   ```typescript
   import Decimal from "decimal.js";

   export interface FinancialBreakdown {
     grossPremium: string;
     netPremium: string;
     taggedPremium: string;
     totalIncome: string;
   }

   export function computeDealMetrics(
     deals: Array<{
       netPremium: string;
       grossPremium: string;
       basePercentage: string;
       commissionPercentage: string;
     }>
   ): FinancialBreakdown {
     let gross = new Decimal(0);
     let net = new Decimal(0);
     let tagged = new Decimal(0);

     for (const d of deals) {
       const dGross = new Decimal(d.grossPremium || 0);
       const dNet = new Decimal(d.netPremium || 0);
       const basePct = new Decimal(d.basePercentage || 13).div(100);

       gross = gross.plus(dGross);
       net = net.plus(dNet);
       tagged = tagged.plus(dNet.times(basePct));
     }

     return {
       grossPremium: gross.toFixed(2),
       netPremium: net.toFixed(2),
       taggedPremium: tagged.toFixed(2),
       totalIncome: tagged.toFixed(2), // Synchronized base income
     };
   }
   ```
4. **Automated Mathematical Parity Suite**:
   A continuous integration test suite runs nightly, asserting that $\text{Tagged Premium}$ matches $\text{Net Premium} \times \text{Base \%}$ across 100% of won records with `0.00` allowable variance.

### 4.8 Strict UI Invariance & Universal Searchable Dropdowns for All Database Data

#### 1. The Strict UI Invariance Rule (Zero Unsolicited Design Changes)
During the Next.js 15 migration, the user interface must remain **pixel-identical** to the existing production system:
* **Preserve Exact Page Layouts:** Every screen (Dashboard, Deals, Pipeline, Accounts, Invoices, Operations, Travel, Settings, and Auth) preserves its exact component hierarchy, margins, grid structure, and visual rhythm.
* **Preserve Typography & Color Tokens:** Maintain exact Tailwind CSS variables, sidebar colors (`bg-sidebar`, `text-sidebar-foreground`), badge palettes, button variants, and borders.
* **Preserve Existing User Workflows:** No forms, table actions, filters, or modals are re-architected visually—only the backend plumbing (Server Actions, RSCs, Drizzle ORM, Clerk Headless API) is modernized.

#### 2. Universal Searchable Dropdowns for All Dynamic Database Data
While maintaining 100% visual styling parity, **every dropdown that consumes dynamic data from PostgreSQL is upgraded to a high-performance Searchable Combobox**. Standard `<Select>` elements with dozens or hundreds of database records become unmanageable; upgrading them allows instant search filtering while keeping the closed trigger button visually indistinguishable from standard selects.

```
┌────────────────────────────────────────────────────────────────────────┐
│             DYNAMIC DATABASE DROPDOWN UPGRADE CATALOG                  │
├─────────────────────────┬──────────────────────────┬───────────────────┤
│ Field / Entity          │ Dynamic Data Source      │ Search Attributes │
├─────────────────────────┼──────────────────────────┼───────────────────┤
│ **Client Selector**     │ `clients` table          │ Name, CNIC, Phone │
│ **Insurance Company**   │ `insurance_companies`    │ Insurer Name      │
│ **Insurance Type**      │ `insurance_types`        │ Class / Type Name │
│ **Deal Stage**          │ `deal_stages`            │ Stage Name        │
│ **Assigned DO / Agent** │ `profiles` (scoped)      │ Full Name, Email  │
│ **Assigned Team Lead**  │ `profiles` (team_lead)   │ Full Name, Team   │
│ **Team Selector**       │ `teams` table            │ Team Name         │
│ **Lead Source**         │ `lead_sources` table     │ Source Name       │
│ **Referral Partner**    │ `referral_leads` / Part. │ Partner Name      │
└─────────────────────────┴──────────────────────────┴───────────────────┘
```

#### 3. Reusable Component Specification (`src/components/shared/SearchableSelect.tsx`)
Built with Radix UI `Popover` + `cmdk` (already installed). The trigger button mirrors the exact height, border, font, placeholder, and chevron styling of standard shadcn/Radix `<SelectTrigger>`:

```tsx
"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string; // e.g. Phone, CNIC, or Team Name
}

interface SearchableSelectProps {
  options: SearchableOption[];
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Select option...",
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  disabled = false,
  className,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* Trigger styled EXACTLY like standard SelectTrigger */}
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full h-9 px-3 py-2 text-sm justify-between font-normal bg-background border-input hover:bg-background/80 shadow-xs",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} className="h-9" />
          <CommandList className="max-h-60 overflow-y-auto">
            <CommandEmpty className="p-3 text-xs text-muted-foreground text-center">
              {emptyText}
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.sublabel || ""}`}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  className="flex items-center justify-between text-sm py-2 px-3 cursor-pointer"
                >
                  <div className="flex flex-col truncate pr-2">
                    <span className="truncate font-medium">{option.label}</span>
                    {option.sublabel && (
                      <span className="text-xs text-muted-foreground truncate">
                        {option.sublabel}
                      </span>
                    )}
                  </div>
                  <Check
                    className={cn(
                      "h-4 w-4 shrink-0 text-primary",
                      value === option.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
```

* **Zero Visual Deviation:** When closed, `SearchableSelect` displays the exact same height, typography, border, and chevron icon as standard selects across the BMS.
* **Instant Type-Ahead Search:** Supports instantaneous multi-word fuzzy matching across primary and secondary attributes (e.g. typing a client's CNIC or phone number immediately filters the client list).
* **Keyboard Accessible:** Users can navigate options using Arrow Up/Down and hit Enter to select, matching high-volume data-entry speeds.

---

## 5. Target Directory & Clean Modular Structure

```
insurekar-bms/
├── src/
│   ├── app/                                 # Next.js 15 App Router (Presentation)
│   │   ├── (auth)/                          # Clerk authentication routes
│   │   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   │   ├── sign-up/[[...sign-up]]/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/                     # Protected routes (AppShell + Guards)
│   │   │   ├── layout.tsx                   # Auth verification, Sidebar, Header
│   │   │   ├── page.tsx                     # Dashboard KPIs & Charts
│   │   │   ├── clients/
│   │   │   │   ├── page.tsx                 # Paginated Clients Table
│   │   │   │   └── [id]/page.tsx            # Client details & linked deals
│   │   │   ├── deals/
│   │   │   │   ├── page.tsx                 # Deals List View (Server Paginated)
│   │   │   │   ├── new/page.tsx             # New Deal Creation (Idempotent Guard)
│   │   │   │   ├── [id]/page.tsx            # Deal Master Record & Editor
│   │   │   │   └── pipeline/page.tsx        # Pipeline Kanban & Funnel
│   │   │   ├── leads/                       # Referral Leads Management Module
│   │   │   │   ├── referral/page.tsx        # Referral Leads List & Partner Filter
│   │   │   │   ├── referral/upload/page.tsx # Bulk CSV/Excel Upload
│   │   │   │   └── unassigned/page.tsx      # Unassigned Leads Management
│   │   │   ├── accounts/
│   │   │   │   ├── invoices/page.tsx
│   │   │   │   ├── receivables/page.tsx
│   │   │   │   ├── payables/page.tsx
│   │   │   │   ├── installments/page.tsx
│   │   │   │   ├── payments/page.tsx
│   │   │   │   ├── tax/page.tsx
│   │   │   │   └── approvals/page.tsx
│   │   │   ├── operations/
│   │   │   │   ├── commissions/page.tsx
│   │   │   │   ├── refunds/page.tsx
│   │   │   │   ├── underwriting/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   ├── new/page.tsx
│   │   │   │   │   └── [id]/page.tsx
│   │   │   │   ├── travel/page.tsx          # Bulk policies & delivery tracking
│   │   │   │   ├── dispatch/page.tsx
│   │   │   │   └── payroll/page.tsx
│   │   │   ├── tickets/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [id]/page.tsx
│   │   │   └── admin/                       # Super Admin only
│   │   │       ├── users/page.tsx
│   │   │       ├── teams/page.tsx
│   │   │       ├── master-data/page.tsx     # Insurers, stages, sources
│   │   │       └── targets/page.tsx
│   │   ├── api/                             # Streaming endpoints & webhooks
│   │   │   ├── webhooks/clerk/route.ts      # Svix Webhook user sync
│   │   │   ├── export/deals/route.ts        # Server-side Excel streaming
│   │   │   ├── documents/invoice/[id]/route.ts # Server-side PDF generation
│   │   │   └── leads/upload/route.ts        # Streaming bulk lead upload
│   │   ├── globals.css
│   │   └── layout.tsx                       # Root layout (<ClerkProvider>, Fonts, Toaster)
│   │
│   ├── actions/                             # Layer 2: Server Actions (Controller Layer)
│   │   ├── deals.actions.ts                 # Create (idempotent), update, correct
│   │   ├── clients.actions.ts               # Create, update (delta-only)
│   │   ├── leads.actions.ts                 # Bulk upload, partner filter, assign to TL, assign to DO
│   │   ├── accounts.actions.ts              # Invoicing, receipts, payment allocation
│   │   ├── operations.actions.ts            # Commission approval, refunds, travel
│   │   └── admin.actions.ts                 # User provisioning, lock, team assignment
│   │
│   ├── lib/                                 # Layer 3: Domain & Services Layer
│   │   ├── services/
│   │   │   ├── deal.service.ts              # Idempotent deal workflows
│   │   │   ├── referral-lead.service.ts     # Ingestion, validation, 2-tier delegation
│   │   │   ├── accounting.service.ts        # FIFO allocation & invoice balances
│   │   │   ├── financial-metrics.service.ts # Won vs Tagged calculation parity
│   │   │   └── commission.service.ts        # 45% approval & tax deductions
│   │   ├── calc.ts                          # Financial calculations (100% preserved)
│   │   ├── deal-record-fields.ts            # Explicit catalog for deal corrections
│   │   ├── deal-instalment-rollup.ts        # Rolled-up sums and balances
│   │   ├── permissions.ts                   # Role permission matrices
│   │   └── format.ts                        # Currency, date, and text formatters
│   │
│   ├── db/                                  # Layer 4: Data Access Layer (Drizzle ORM)
│   │   ├── index.ts                         # Pooled PostgreSQL client
│   │   ├── schema/                          # Explicit TypeScript Schemas
│   │   │   ├── auth.ts                      # Profiles (linked to Clerk ID), roles
│   │   │   ├── clients.ts                   # Clients & client contacts
│   │   │   ├── deals.ts                     # Deals, stages, custom installments
│   │   │   ├── leads.ts                     # Referral leads, batches, assignment logs
│   │   │   ├── accounts.ts                  # Invoices, payables, receivables, ledger
│   │   │   ├── operations.ts                # Travel postings, refunds, underwriting
│   │   │   ├── master.ts                    # Companies, insurance types, sources
│   │   │   └── index.ts                     # Schema barrel export
│   │   ├── queries/                         # Optimized SQL queries & indexes
│   │   └── relations.ts                     # Full foreign-key relational graph
│   │
│   ├── jobs/                                # Background Workers (Trigger.dev)
│   │   ├── monthly-commissions.job.ts       # Nightly & month-end commission batch runs
│   │   ├── overdue-installments.job.ts      # Daily overdue checks & aging sweeps
│   │   └── lead-assignment-digest.job.ts    # Unassigned leads reminder & SLA escalations
│   │
│   ├── components/                          # UI Component Tree
│   │   ├── ui/                              # shadcn/ui components (Radix + Tailwind)
│   │   ├── shared/                          # PageHeader, MoneyInput, DateField
│   │   ├── deals/                           # DealAmountTable, DealCustomInstalments
│   │   ├── leads/                           # ReferralBulkUploadModal, PartnerFilterSelect
│   │   ├── accounts/                        # InvoiceTable, PaymentAllocationModal
│   │   └── layout/                          # AppShell, Sidebar, Header, UserMenu
│   │
│   └── middleware.ts                        # Clerk edge protection & route matchers
```

---

## 6. How Features Will Work in Next.js + Clerk

### 6.1 Deal Lifecycle & Server Action Execution Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Broker / Admin (Browser)
    participant MW as Clerk Middleware
    participant RSC as React Server Component
    participant SA as Server Action (Controller)
    participant Svc as Domain Service
    participant DAL as Drizzle ORM (DAL)
    participant DB as PostgreSQL Database

    User->>MW: Request /deals
    MW->>MW: Verify Clerk Session & Claims
    MW->>RSC: Forward with Clerk User ID & Role
    RSC->>DAL: dealsQuery.getPaginatedDeals({ limit: 50, teamId })
    DAL->>DB: SQL Query (Indexed & Scoped)
    DB-->>DAL: Records
    DAL-->>RSC: Typed Data
    RSC-->>User: Rendered HTML + Client Grid

    User->>SA: Submit New Deal (Form Action)
    SA->>SA: Validate Zod Schema & Submission Guard Key
    SA->>Svc: dealService.createDeal(validatedData)
    Svc->>DAL: Execute create_deal_idempotent() RPC
    DAL->>DB: Atomic Transaction with Lock
    DB-->>DAL: Result
    DAL-->>Svc: Deal Entity
    Svc-->>SA: Success Result
    SA->>User: Revalidate Path & Redirect /deals/[id]
```

### 6.2 Referral Leads Pipeline Architecture: Bulk Ingestion & Two-Tier Delegation

The Referral Leads module enables high-volume partner acquisition, streamlined lead processing, and auditable accountability across management tiers.

```
┌────────────────────────────────────────────────────────────────────────┐
│               TWO-TIER REFERRAL LEAD DELEGATION PIPELINE               │
├────────────────────────────────────────────────────────────────────────┤
│  STEP 1: Bulk Upload (Admin / Management)                              │
│          Upload multi-thousand lead CSV/XLSX with partner attribution  │
│                                                                        │
│  STEP 2: Partner Filter & Tier-1 Assignment (Admin / Management)       │
│          Filter unassigned pool by Referral Partner -> Assign to TL   │
│                                                                        │
│  STEP 3: Tier-2 Assignment (Team Lead)                                 │
│          Team Lead reviews team pool -> Assigns to subordinate DO      │
│                                                                        │
│  STEP 4: Conversion & Deal Creation (DO)                               │
│          DO contacts lead -> 1-Click Convert to Client + Deal Record   │
└────────────────────────────────────────────────────────────────────────┘
```

#### 1. Drizzle ORM Schema Definition (`src/db/schema/leads.ts`)
```typescript
import { pgTable, uuid, text, timestamp, numeric, varchar, integer, index } from "drizzle-orm/pg-core";
import { profiles, teams } from "./auth";
import { insuranceTypes } from "./master";

export const leadBatches = pgTable("lead_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchNumber: varchar("batch_number", { length: 50 }).notNull().unique(),
  uploadedBy: text("uploaded_by").notNull(), // Clerk User ID
  totalRecords: integer("total_records").notNull(),
  validRecords: integer("valid_records").notNull(),
  failedRecords: integer("failed_records").notNull().default(0),
  fileName: text("file_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const referralLeads = pgTable("referral_leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: uuid("batch_id").references(() => leadBatches.id),
  referralPartnerName: varchar("referral_partner_name", { length: 255 }).notNull(),
  
  // Client Contact Details
  clientName: varchar("client_name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }).notNull(),
  email: varchar("email", { length: 255 }),
  nationalIdCnic: varchar("national_id_cnic", { length: 50 }),
  
  // Insurance Context
  insuranceTypeId: uuid("insurance_type_id").references(() => insuranceTypes.id),
  estimatedPremium: numeric("estimated_premium", { precision: 14, scale: 2 }),
  notes: text("notes"),
  
  // Status & Lifecycle
  status: varchar("status", { length: 50 })
    .notNull()
    .default("unassigned"), // 'unassigned' | 'assigned_to_team' | 'assigned_to_do' | 'converted' | 'discarded'

  // Two-Tier Hierarchical Assignment
  assignedTeamId: uuid("assigned_team_id").references(() => teams.id),
  assignedTeamLeadId: uuid("assigned_team_lead_id").references(() => profiles.id),
  assignedDoId: uuid("assigned_do_id").references(() => profiles.id),
  
  // Audit Trail
  assignedByAdminId: text("assigned_by_admin_id"),
  assignedByTlId: text("assigned_by_tl_id"),
  convertedDealId: uuid("converted_deal_id"),
  convertedClientId: uuid("converted_client_id"),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  partnerIdx: index("idx_referral_partner").on(table.referralPartnerName),
  statusIdx: index("idx_referral_status").on(table.status),
  teamLeadIdx: index("idx_referral_team_lead").on(table.assignedTeamLeadId),
  assignedDoIdx: index("idx_referral_do").on(table.assignedDoId),
  phoneIdx: index("idx_referral_phone").on(table.phone),
}));
```

#### 2. Sequence Diagram: Bulk Ingestion & Two-Tier Assignment Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin / Management
    actor TL as Team Lead
    actor DO as Development Officer (DO)
    participant SA as Next.js Server Action
    participant Svc as ReferralLeadService
    participant DB as PostgreSQL (Drizzle ORM)

    Note over Admin,DB: Step 1: Bulk Upload & Partner Ingestion
    Admin->>SA: Upload CSV/XLSX (/leads/referral/upload)
    SA->>Svc: parseAndValidateLeads(fileStream)
    Svc->>Svc: Zod validation & phone/CNIC deduplication
    Svc->>DB: INSERT into lead_batches & referral_leads (status: 'unassigned')
    DB-->>Admin: Batch Summary (e.g. 500 Leads Ingested)

    Note over Admin,DB: Step 2: Tier-1 Assignment by Referral Partner
    Admin->>SA: Filter by Partner (e.g. "Bank Alfalah") & Assign to Team Lead
    SA->>SA: assertAdmin() or assertManagement()
    SA->>Svc: assignLeadsToTeamLead(leadIds, teamLeadId, teamId)
    Svc->>DB: UPDATE referral_leads SET assigned_team_id = $1, assigned_team_lead_id = $2, status = 'assigned_to_team'
    DB-->>Admin: Notification: Leads dispatched to Team Lead

    Note over TL,DB: Step 3: Tier-2 Assignment (Team Lead to Subordinate DO)
    TL->>SA: View Team Pool (/leads/referral) & Select Leads
    SA->>SA: assertTeamLeadOrAbove(teamId)
    SA->>Svc: assignLeadsToSubordinateDO(leadIds, subordinateDoId)
    Svc->>DB: Verify DO belongs to TL's team
    Svc->>DB: UPDATE referral_leads SET assigned_do_id = $1, status = 'assigned_to_do'
    DB-->>TL: Leads assigned to DO

    Note over DO,DB: Step 4: Lead Conversion into Deal
    DO->>SA: Click "Convert to Deal" from DO Dashboard
    SA->>Svc: convertLeadToDeal(leadId)
    Svc->>DB: Create Client profile (source = referralPartnerName)
    Svc->>DB: Initialize Deal Draft (assigned_do_id = DO, team_lead_id = TL)
    Svc->>DB: UPDATE referral_leads SET status = 'converted'
    DB-->>DO: Redirect to /deals/[newDealId] with prefilled fields
```

#### 3. Core Functional Capabilities
* **Bulk Ingestion Route Handler & Action**:
  - Accepts `.csv` and `.xlsx` multipart file uploads up to 50MB.
  - Streaming line-by-line parser using `fast-csv` or `xlsx` stream buffers on the server.
  - Normalizes Pakistani phone numbers (`03xx-xxxxxxx` $\rightarrow$ `+923xxxxxxxxx`) and CNICs (`xxxxx-xxxxxxx-x`).
  - Flags duplicate leads against active database records without halting the entire batch.
* **Partner Filter & Batch Assignment (Admin & Management Only)**:
  - High-performance dropdown pulling `SELECT DISTINCT referral_partner_name FROM referral_leads`.
  - Filter by multiple partners, date ranges, and upload batches.
  - Select All / Paginated Checkbox mechanism allows assigning hundreds of leads in a single atomic Server Action.
* **Team Lead Supervisory Queue**:
  - Scoped to `assigned_team_id = session.teamId`.
  - Team Lead can inspect lead details, view notes, and delegate to active DOs in their team roster with balanced workload distribution.
* **Audit Trail & Lead History**:
  - Tracks timestamp and user ID for every state transition: upload $\rightarrow$ assigned to TL $\rightarrow$ assigned to DO $\rightarrow$ converted to Deal.

---

## 7. Code Cleanup & De-cluttering Strategy

### What Gets Deleted / Removed:
1. **Lovable Wrappers**:
   - Delete `@lovable.dev/cloud-auth-js`
   - Delete `@lovable.dev/vite-tanstack-config`
   - Delete `src/lib/lovable-error-reporting.ts`
2. **Supabase Client Auth Redundancies**:
   - Delete `src/lib/auth.tsx` (Replaced by Clerk's `useAuth()`, `useUser()`, and `<ClerkProvider>`)
   - Delete `src/components/SessionTimeout.tsx` (Handled natively by Clerk)
   - Delete `src/integrations/supabase/previewAuthStorage.ts`
3. **TanStack Start & Nitro Engine**:
   - Delete `nitro`, `@tanstack/react-start`, `@tanstack/router-plugin`, `@tanstack/react-router`
   - Delete `vite.config.ts`, `bun.lock`, `bunfig.toml`
   - Delete flat route files in `src/routes/*`
4. **Obsolete Configs**:
   - Delete `components.json` (replaced with standard Next.js shadcn config)
   - Clean up `package.json` to remove 25+ unused development and bundler packages.

### What Gets Reused & Preserved (Zero Loss of Work):
1. **Domain Logic (`src/lib/`)**:
   - `src/lib/calc.ts` (Commission & financial formulas)
   - `src/lib/deal-record-fields.ts` (Validation & field schemas)
   - `src/lib/deal-instalment-rollup.ts`
   - `src/lib/format.ts`
   - `src/lib/permissions.ts`
2. **UI Component Primitives (`src/components/ui/`)**:
   - All 40+ Radix/Tailwind components (`button.tsx`, `dialog.tsx`, `input.tsx`, `table.tsx`, `select.tsx`, etc.) are 100% compatible with Next.js 15.
3. **Business Components**:
   - `DealAmountTable.tsx`, `DealCustomInstalments.tsx`, `MoneyInput.tsx`, `DateField.tsx`, `PipelineKanban.tsx` transfer directly to Next.js Client Components (`"use client"`).
4. **PostgreSQL Database**:
   - All 58 migrations, tables, triggers, RPC functions, and accounting triggers remain completely preserved.

---

## 8. High-Volume Scalability Blueprint

To ensure the platform seamlessly handles thousands of clients, policies, and transactions:

### 1. Database Connection Pooling & Timeouts
- Next.js connects through PostgreSQL's **Supavisor / PgBouncer Transaction Pooler** (Port `6543`).
- **Disable Prepared Statements:** Port `6543` transaction pooling breaks with `postgres.js` default prepared statements—explicitly configure `postgres(url, { prepare: false })`.
- **Enforce DB-Level Timeouts:** Set Postgres `statement_timeout` (e.g., `10s`) and `lock_timeout` (e.g., `3s`) alongside HTTP `AbortSignal.timeout()` so stalled locks or runaway queries cannot pile up.

### 2. Hybrid Pagination Strategy (Keyset Cursor + Bounded Offset)
- No table loads unfiltered datasets into the browser.
- **Cursor (Keyset) Pagination for High-Volume Lists:** Use composite keyset pagination on `(created_at DESC, id DESC)` for `deals`, `invoices`, `deal_installments`, and `audit_events` so performance stays constant across 100,000+ rows.
- **Bounded `OFFSET` Only Where Required:** Reserve `OFFSET` strictly for small/medium admin tables where users explicitly need numbered page jumps.
  ```typescript
  // Keyset pagination for high-volume deals/ledgers
  const records = await db.query.deals.findMany({
    where: and(
      eq(deals.team_id, userTeamId),
      cursor ? or(
        lt(deals.created_at, cursor.createdAt),
        and(eq(deals.created_at, cursor.createdAt), lt(deals.id, cursor.id))
      ) : undefined
    ),
    limit: 50,
    orderBy: [desc(deals.created_at), desc(deals.id)],
  });
  ```

### 3. High-Performance Database Indexing Strategy (Sub-Millisecond Fetching at Scale)

In a high-volume brokerage with 100,000+ policies, installments, and receipts, standard sequential table scans will freeze the database and cause query timeouts. We will implement four targeted categories of PostgreSQL indexes to ensure sub-millisecond data fetching:

#### A. Compound B-Tree Indexes (Multi-Column Query Optimization)
Matches the exact filter-and-sort patterns used across the BMS dashboards:
* **`deals(team_id, created_at DESC)`**: Instant DO/Team filtered deal listings sorted newest-first without in-memory sorting.
* **`deals(client_id, stage_id)`**: Instant retrieval of all won/active policies for a specific client profile.
* **`deal_installments(deal_id, status, due_date ASC)`**: Fast retrieval of unpaid installments for receipt allocations.
* **`invoices(client_id, status, due_date ASC)`**: Immediate loading of overdue client statements for accounts receivable.
* **`travel_posting_rows(posting_id, commission_approval)`**: Sub-millisecond loading of travel batches with pending management approvals.

#### B. Partial / Filtered Indexes (Zero Overhead for Historical Data)
Partial indexes index *only active or pending rows*, keeping index sizes tiny (kilobytes instead of gigabytes) and queries ultra-fast:
```sql
-- Indexes ONLY pending/unpaid installments (ignoring millions of historical paid rows)
CREATE INDEX idx_installments_pending ON deal_installments (due_date ASC)
WHERE status IN ('pending', 'partial', 'overdue');

-- Indexes ONLY policies requiring management commission approval (>45%)
CREATE INDEX idx_travel_pending_approval ON travel_posting_rows (created_at DESC)
WHERE commission_approval = 'pending';

-- Indexes ONLY open tickets for real-time SLA warning dashboards
CREATE INDEX idx_tickets_active ON tickets (team_id, priority, created_at DESC)
WHERE status != 'closed';
```

#### C. Foreign Key Covering Indexes (Eliminating Slow Table Joins)
PostgreSQL does not automatically index foreign key columns. Unindexed foreign keys cause full sequential table scans on parent-child joins:
* `idx_deals_lead_source`: `deals(lead_source_id)`
* `idx_deals_insurance_company`: `deals(insurance_company_id)`
* `idx_deals_insurance_type`: `deals(insurance_type_id)`
* `idx_deal_docs_deal`: `deal_documents(deal_id)`
* `idx_refund_remarks_refund`: `refund_remarks(refund_id)`

#### D. Trigram / GIN Search Indexes (Instant Client & Policy Search)
A multi-column `gin_trgm_ops` index performs poorly on `OR` search predicates. Instead, use a single stored generated `search_text` column indexed once:
```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE clients
ADD COLUMN search_text TEXT GENERATED ALWAYS AS (
  coalesce(name, '') || ' ' || coalesce(national_id, '') || ' ' || coalesce(phone, '')
) STORED;

-- Instant search by Client Name, CNIC / National ID, or Phone number
CREATE INDEX idx_clients_search_trgm
ON clients USING gin (search_text gin_trgm_ops);

-- Instant search by Policy Number or Tracking ID
CREATE INDEX idx_deals_policy_no_trgm ON deals 
USING gin (policy_number gin_trgm_ops);
```

### 4. Schema Migration Safety (Protecting Existing Triggers & RLS)
- **Never run `drizzle-kit push`** against a database containing the 58 existing migrations, custom PostgreSQL triggers, RLS policies, and RPCs—it can drop or desync unmanaged objects.
- Baseline the Drizzle schema cleanly, use `drizzle-kit generate` with manual SQL review, and keep complex accounting RPCs versioned in explicit SQL migrations.

---

### 5. PostgreSQL Engineering Best Practices (Enforced in Next.js Architecture)

The following PostgreSQL and query engineering standards are **mandatory** in the Next.js + Drizzle migration. Each one maps to a known anti-pattern found in the current TanStack codebase.

#### 5.1 Fetch Only What You Need — Never `SELECT *`
- **Current problem:** `supabase.from('deals').select('*')` downloads every column (including large `JSON` blobs, `notes`, `document_urls`) to the browser even when only the pipeline card needs `id`, `stage_id`, `gross_premium`, `client_name`.
- **Rule:** Every Drizzle query explicitly names the columns returned. Use `db.query.deals.findMany({ columns: { id: true, stageId: true, grossPremium: true } })`. Never `findMany()` without a `columns` projection on wide tables.
- **For counts:** Always `SELECT COUNT(*) FROM deals WHERE ...` via Drizzle's `db.select({ count: count() }).from(deals).where(...)` — never fetch all rows just to call `.length` in JavaScript.

#### 5.2 Join at the Database Layer — Not in JavaScript
- **Current problem:** Deals are fetched, then client names are looked up separately in a second query (`useEffect` waterfall), or a full clients array is loaded to find one name.
- **Rule:** Use Drizzle relations (`with: { client: true, insuranceCompany: true, assignedDo: true }`) to perform a single JOIN in PostgreSQL. Never loop over an array of IDs and issue N individual queries.
- **For aggregate summaries** (e.g., total premium per team, deal counts by stage): Run `GROUP BY` + `SUM`/`COUNT` inside a single SQL aggregation query on the server — never fetch raw rows to the browser and `.reduce()` them in JavaScript.

#### 5.3 Required PostgreSQL Extensions
Activate in `CREATE EXTENSION IF NOT EXISTS`:

| Extension | Purpose | Status |
|-----------|---------|--------|
| `pg_trgm` | GIN trigram search on client names, CNICs, policy numbers (see §8.3D) | Plan §8.3D |
| `pgcrypto` | `gen_random_uuid()` for UUID primary keys; `crypt()` for sensitive lookups | Add via migration |
| `pg_cron` | Scheduled DB-side jobs: daily overdue installment aging sweeps, monthly commission recalculation, overnight archive scans — no app-layer cron needed | Add via migration |
| `pgmq` | Lightweight PostgreSQL message queue for background jobs (commission approval notifications, bulk lead assignment fan-out) without an external broker | Evaluate before Phase 4 |

> [!NOTE]
> `pg_cron` and `pgmq` are available on Supabase's Pro/Team plans. Verify availability on the production project before scheduling. If unavailable, use Trigger.dev / Inngest (§3.2) instead.

#### 5.4 UTC Storage & PKT Display — Timezone Handling in Triggers
- **Current risk:** If any trigger or server-side function uses `CURRENT_TIMESTAMP` without an explicit timezone cast or mixes `TIMESTAMPTZ` with `TIMESTAMP` comparisons, date filters break across the PKT/UTC boundary (UTC+5).
- **Rules enforced in Next.js migration:**
  1. **All `TIMESTAMP` columns are `TIMESTAMPTZ`** (timestamp with time zone). Postgres stores them in UTC internally.
  2. **All triggers use `NOW()`** (which returns UTC in Postgres) — never `CURRENT_TIMESTAMP AT TIME ZONE 'PKT'`. *(Verify existing triggers `zz_log_activity`, `deals_autofill`, `trg_payment_apply` follow this — patch any that do not.)*
  3. **App layer converts to PKT for display only:** `new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi' }).format(date)` — stored value never changes.
  4. **Date arithmetic uses `INTERVAL`:** `NOW() - INTERVAL '30 days'`, `due_date + INTERVAL '7 days'` — never JavaScript `Date` math for deadline calculations.
  5. **Date range filters pass UTC boundaries:** Server Actions receive PKT date strings, convert to UTC with `dayjs.tz(date, 'Asia/Karachi').utc()`, and pass UTC timestamps to Drizzle — never raw locale strings into SQL.

```sql
-- ✅ CORRECT: trigger stores UTC
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW(); -- NOW() returns UTC TIMESTAMPTZ
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ❌ WRONG: local string ambiguity
-- NEW.updated_at := CURRENT_TIMESTAMP::TEXT;
```

#### 5.5 Use CHECK Constraints for New Enums (Not PostgreSQL ENUM Types)
- **Current problem:** `app_role` is a PostgreSQL `ENUM` type with 4 hardcoded values. Adding a 5th role (e.g., `b2b_partner`) requires `ALTER TYPE app_role ADD VALUE 'b2b_partner'` — a DDL statement that cannot be rolled back in a standard transaction and requires a full Drizzle schema resync.
- **Rule for all new tables:** Use `TEXT NOT NULL` column + `CHECK` constraint:
```sql
-- New tables use TEXT + CHECK — not PostgreSQL ENUM
ALTER TABLE referral_leads ADD COLUMN status TEXT NOT NULL DEFAULT 'unassigned'
  CHECK (status IN ('unassigned', 'assigned_tl', 'assigned_do', 'converted', 'lost'));

-- Adding a new value later is a simple, transactional migration:
ALTER TABLE referral_leads DROP CONSTRAINT referral_leads_status_check;
ALTER TABLE referral_leads ADD CONSTRAINT referral_leads_status_check
  CHECK (status IN ('unassigned', 'assigned_tl', 'assigned_do', 'converted', 'lost', 'duplicate'));
```
- **Existing `app_role` ENUM is preserved as-is** to avoid breaking the 58 existing triggers and RPCs. Only new tables follow this rule.

#### 5.6 Keyset Cursor Pagination — No LIMIT/OFFSET on High-Volume Tables
*(Already documented in §8.2 above — reference only.)*
- Never use `LIMIT N OFFSET M` on `deals`, `invoices`, `deal_installments`, or `audit_events`. Use composite `(created_at DESC, id DESC)` keyset cursors as shown in §8.2.
- `OFFSET` is permitted only on small admin tables (insurance companies, teams, users) where row counts stay below ~500.

#### 5.7 Use Migrations — Never Direct Schema Edits or Archive Columns
*(Already documented in §8.4 above — reference only.)*
- Every schema change goes through a versioned SQL migration file in `supabase/migrations/` reviewed before `drizzle-kit generate`.
- **Do not add `is_archived BOOLEAN DEFAULT false` columns to hide soft-deleted rows.** Instead, add a **partial index** that excludes archived rows from active queries (see §8.3B), or create a named view for the filtered active set.

#### 5.8 Filtered Views for Soft-Deleted / Archived Data
When a table accumulates soft-deleted rows that must be excluded from all active queries and analytics:
```sql
-- Create a view that only surfaces non-deleted, active deals (see Section 12)
CREATE VIEW active_deals AS
  SELECT * FROM deals
  WHERE deleted_at IS NULL
    AND stage_id != (
      SELECT id FROM deal_stages WHERE slug = 'lost' LIMIT 1
    );

-- Secure the view with RLS (the view inherits RLS from the underlying table
-- when SECURITY INVOKER; use SECURITY DEFINER only for pre-aggregated read-only views)
ALTER VIEW active_deals SET (security_invoker = true);
```
- Application code and analytics queries read `active_deals` (or explicitly filter `deleted_at IS NULL`) by default; raw `deals` is queried only in the Admin Trash/Restore screen or audit logs.

#### 5.9 Authorization Rules Written in the Database (Defense-in-Depth)
- **Core principle:** Authorization must exist at **two layers simultaneously** — the application layer (Clerk session + Server Action guards as in §2.1) and the database layer (PostgreSQL RLS + functions).
- **Isolate authorization logic:** Write `role_allows(role TEXT, perm_key TEXT)` and `can_see_deal(deal_id UUID, actor_id UUID)` as PostgreSQL functions. These are callable from both Server Actions and Supabase PostgREST — so a future API client cannot bypass app-layer checks.
- **RLS as defense-in-depth — never as the sole `WHERE` clause:** *(Already noted in §2.3.)* RLS policies are a safety net that catches accidental bypasses; they are not a substitute for explicit `WHERE team_id = $teamId` clauses in Drizzle queries. Relying solely on RLS causes invisible performance problems (the planner cannot optimize an implicit policy filter as well as an explicit column predicate).

```sql
-- Example: DB-layer authorization function
CREATE OR REPLACE FUNCTION can_edit_deal(p_deal_id UUID, p_actor_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM deals d
    JOIN profiles p ON p.id = p_actor_id
    WHERE d.id = p_deal_id
      AND (
        p.role IN ('admin', 'management')
        OR d.assigned_do_id = p_actor_id
        OR d.team_lead_id = p_actor_id
      )
  );
$$;
```

#### 5.10 Backup Strategy (Supabase PITR + Automated Weekly Cloudflare R2 Backups)
- **Supabase Point-in-Time Recovery (PITR):** Enable PITR on the production Supabase project (available on Pro/Team plan) for second-level recovery within the retention window (7–30 days).
- **Automated Weekly `pg_dump` to Cloudflare R2:** Every Sunday at `02:00 UTC` (`07:00 PKT`), an automated job (GitHub Actions scheduled workflow / worker — see **Section 11.4**) runs `pg_dump --format=custom` against the direct PostgreSQL connection (Port `5432`) and uploads the compressed dump + SHA-256 checksum to the private `insurekar-db-backups` Cloudflare R2 bucket.
- **Pre-Migration Snapshots:** Before every significant schema migration (new table, column change, index), take a named manual snapshot from Supabase Dashboard → Database → Backups.
- **Never drop a column without a retention period:** Add `_deprecated_` prefix to the column, run for 2 weeks in production, then drop in a follow-up migration. This ensures backups from the transition period are still restorable.

---

## 9. Phased Execution Roadmap

### Phase Breakdown

#### Phase 1: Database & Schemas (Nov 27 – Nov 29)
* Introspect existing PostgreSQL schema and baseline Drizzle ORM definitions in `src/db/schema/`.
* Adapt `profiles` table to bridge Clerk user strings (`user_xxx`) with database UUIDs.
* Create migration for `referral_leads` and `lead_batches` tables with compound indexes on `(referral_partner_name, status, assigned_team_lead_id)`.
* Implement compound indexes for DO and Team Lead attribution: `idx_deals_assigned_do` and `idx_deals_team_lead`.

#### Phase 2: Next.js 15 App Router & Clerk RBAC Setup (Nov 30 – Dec 03)
* Initialize Next.js 15 App Router structure with React Server Components.
* Configure `@clerk/nextjs` with Edge Middleware protection and public metadata sync.
* Implement the 4-tier Role Enforcement Matrix:
  - **Admin**: Full master data CRUD, user management, and global reports.
  - **Management**: Global view of all deals/dashboards/reports; **strict block on deleting master data**.
  - **Team Lead**: Strictly scoped to assigned team; DO supervision and team deals.
  - **DO**: Strictly scoped to creating clients, creating/updating own deals, uploading documents.
* Set up Svix webhook listener for idempotent profile synchronization.

#### Phase 3: Core Domain Migration & Bug Resolution (Dec 04 – Dec 11)
* **Resolve Bug #1 (DO vs. Team Lead Business Attribution)**:
  - Implement `buildProductionFilter()` in the Data Access Layer to decouple direct producer sales (`assigned_do_id`) from supervisory oversight (`team_lead_id`).
  - Update Dashboard and Funnel filters to offer explicit toggles: "My Direct Production" vs. "Team Member Production".
* **Resolve Bug #2 (Won Business vs. Tagged Premium Mathematical Parity)**:
  - Centralize all financial calculations in `src/lib/services/financial-metrics.service.ts` using `Decimal.js`.
  - Snapshot `base_percentage` immutably on deal creation.
  - Enforce uniform recognition criteria across single-payment and custom installment deals.
* Port AppShell, Sidebar, Header, and Master Data pages.
* Port Deal Creation with synchronous guard key and idempotent RPC invocation.

#### Phase 4: Referral Leads Module & Operations (Dec 12 – Dec 19)
* **Referral Leads Bulk Upload & Ingestion**:
  - Implement streaming multipart CSV/XLSX file ingestion in `src/app/api/leads/upload/route.ts`.
  - Enforce Zod validation and phone number/CNIC deduplication.
* **Two-Tier Hierarchical Assignment**:
  - Tier 1: Admin & Management interface to filter unassigned leads by Referral Partner Name and assign in bulk to Team Leads.
  - Tier 2: Team Lead interface to review assigned pool and delegate leads to subordinate DOs.
  - DO 1-Click Conversion: Action to convert assigned lead directly into Client + Deal.
* Port Invoices, Accounts Receivable, FIFO payment allocation, Travel Postings, and Commission Approvals.
* **Cloudflare R2 Media & Backup Integration (Section 11)**:
  - Wire presigned `PUT`/`GET` R2 endpoints for documents, images, and videos (`insurekar-media`).
  - Run `scripts/migrate-storage-to-r2.ts` to backfill existing Supabase Storage objects into R2 with dual-read fallback.
  - Enable `.github/workflows/weekly-db-backup.yml` to push weekly `pg_dump` archives to `insurekar-db-backups`.

#### Phase 5: Verification & Zero-Variance Cutover Gate (Dec 20 – Dec 23)
* **Financial Parity Gate**: Run automated verification asserting `0.00` variance across 100% of historical deal balances, installment statuses, and tagged figures.
* **RBAC Penetration Testing**: Verify that Management cannot delete master data, Team Leads cannot access outside teams, and DOs cannot read other agents' deals.
* **R2 Backup & Media Gate**: Run one manual `pg_dump` → R2 upload + `pg_restore` test on staging, and verify presigned document/image/video uploads & permission-gated downloads.
* **Performance Benchmark**: Verify sub-100ms response times on paginated deals and instantaneous Excel streaming.
* Production cutover and DNS switch.

### Post-Migration Roadmap (Phase 6 — Domain Upgrades After Cutover)
To avoid mixing a framework port with a core-accounting schema rewrite, the following major domain upgrades are scheduled *after* Next.js + Clerk cutover is verified:
1. Immutable double-entry general ledger (`journal_entries` + `ledger_lines`).
2. Versioned policy endorsements (`parent_policy_id` + temporal snapshots).
3. Insurer Bordereaux reconciliation & Unallocated Cash (Suspense) account.

```mermaid
gantt
    title Next.js 15 + Clerk Migration & Updates Timeline
    dateFormat  YYYY-MM-DD
    section Phase 1: DB & Schemas
    Introspect Postgres & Baseline Drizzle Schema :2026-11-27, 2d
    Create referral_leads & Batch Tables          :2026-11-29, 1d
    section Phase 2: Next.js 15 & Clerk RBAC
    Initialize Next.js 15 App Router & Middleware :2026-11-30, 1d
    Implement 4-Tier RBAC & Master Data Locks     :2026-12-01, 2d
    Svix Webhook Sync for Profiles               :2026-12-03, 1d
    section Phase 3: Core Domain & Bug Fixes
    Fix Bug 1: DO vs Team Lead Attribution       :2026-12-04, 2d
    Fix Bug 2: Won vs Tagged Premium Parity      :2026-12-06, 2d
    Migrate Clients & Master Data (Protected)    :2026-12-08, 2d
    Migrate Deals, Pipeline & Installments       :2026-12-10, 2d
    section Phase 4: Referral Leads & Operations
    Bulk Lead Upload Engine (CSV/XLSX)           :2026-12-12, 2d
    Two-Tier Assignment & Partner Filter         :2026-12-14, 2d
    Invoices, FIFO Allocation & Commissions      :2026-12-16, 2d
    Travel Postings & Delivery Tracking          :2026-12-18, 2d
    section Phase 5: Parity & Cutover
    Zero-Variance Parity Run & RBAC Security Audit:2026-12-20, 2d
    Production Deployment & Cutover              :2026-12-22, 1d
```


---

## 10. UI/UX Standards & Design System (Data-Heavy Tables & Forms)

The current production UI (`crm.insurekar.pk`) has several visual patterns that increase cognitive load for agents managing 100+ deals per day. The following standards are **mandatory** in the Next.js migration and must be enforced via shared component primitives in `src/components/ui/` — not scattered per-page overrides.

> [!IMPORTANT]
> These standards apply to every table, form, and navigation element in the BMS. The goal is **clarity for field agents** who scan hundreds of rows daily, not aesthetic preference.

### 10.1 Navigation Tabs — Underline Style (No Grey Blocks)
- **Current issue:** Heavy grey background blocks on tab bars (e.g., Deal tabs: Overview / Installments / Documents / Notes) add visual noise and compete with the page content for attention.
- **Standard:** Use `<TabsList>` with `variant="underline"` — a clean bottom border on the active tab only, transparent background, and a subtle badge counter (`<TabsTrigger badge={3}>`) for unread items. No filled background blocks.

```tsx
// src/components/ui/tabs.tsx — extend with underline variant
<Tabs defaultValue="installments">
  <TabsList variant="underline">
    <TabsTrigger value="overview">Overview</TabsTrigger>
    <TabsTrigger value="installments" badge={pendingCount}>
      Installments
    </TabsTrigger>
    <TabsTrigger value="documents">Documents</TabsTrigger>
  </TabsList>
</Tabs>
```

### 10.2 Table Header — Soft Background Highlight
- **Standard:** Apply `bg-muted/50` (or equivalent `bg-slate-50 dark:bg-slate-800/50`) to `<TableHeader>` rows so column titles stand out immediately from data rows without heavy borders. Use `text-xs font-semibold uppercase tracking-wide text-muted-foreground` for header text.

```tsx
<TableHeader className="bg-muted/50">
  <TableRow>
    <TableHead className="text-xs font-semibold uppercase tracking-wide">Client</TableHead>
    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">Premium</TableHead>
  </TableRow>
</TableHeader>
```

### 10.3 Sort Icon Accent Color — Primary Blue
- **Standard:** Sortable column headers show a `ChevronUp` / `ChevronDown` icon in `text-primary` (not muted grey) so users instantly recognize interactive columns. Unsorted columns show a neutral double-arrow (`ChevronsUpDown`) in `text-muted-foreground/40`.

### 10.4 Row Dividers — Light Grey Only
- **Standard:** Use `divide-y divide-border/50` (very light grey, ~10–15% opacity) for horizontal row separators. Remove heavy solid borders. The row's own hover state (`hover:bg-muted/30`) provides sufficient visual separation.

### 10.5 Row Height — Generous Vertical Padding
- **Standard:** All `<TableRow>` cells use `py-3 px-4` (12px top/bottom, 16px left/right). Never `py-1` or `p-2` for data-heavy BMS tables — cramped rows increase read errors.
- For small reference tables (insurance companies, teams list): `py-2 px-3` is acceptable.

### 10.6 Action Buttons — Icon-Only with Tooltip
- **Current issue:** Repeated "View / Edit / Delete" text links in every row consume 60–80px of horizontal space and create textual noise across 50-row tables.
- **Standard:** Replace with icon-only `<Button variant="ghost" size="icon">` with accessible `<Tooltip>`:

```tsx
<div className="flex items-center gap-1">
  <Tooltip>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon" onClick={() => router.push(`/deals/${deal.id}`)}>
        <Eye className="h-4 w-4" />
        <span className="sr-only">View deal</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>View Deal</TooltipContent>
  </Tooltip>
  <Tooltip>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon" onClick={() => openEditDialog(deal.id)}>
        <Pencil className="h-4 w-4" />
        <span className="sr-only">Edit deal</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>Edit</TooltipContent>
  </Tooltip>
</div>
```

### 10.7 Numeric & Currency Columns — Right-Aligned
- **Standard:** Every column containing a currency amount, percentage, count, or numeric ID must have `text-right` on both the `<TableHead>` and all `<TableCell>` values in that column. This aligns decimal points and allows instant visual comparison of values across rows.
- Use a shared `<MoneyCell amount={deal.grossPremium} />` component that formats via `Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' })` and applies `text-right tabular-nums font-mono text-sm`.

### 10.8 Status Values — Pill / Chip Badges
- **Current issue:** Status values (`Paid`, `Unpaid`, `Pending`, `Won`, `Lost`, `Active`) are rendered as plain text, making them hard to scan across 50 rows.
- **Standard:** Every status value uses a `<Badge>` with a semantic color variant:

```tsx
// src/components/ui/status-badge.tsx
const STATUS_VARIANTS: Record<string, { variant: BadgeVariant; label: string }> = {
  paid:         { variant: "success",   label: "Paid" },
  unpaid:       { variant: "destructive", label: "Unpaid" },
  pending:      { variant: "warning",   label: "Pending" },
  partial:      { variant: "warning",   label: "Partial" },
  overdue:      { variant: "destructive", label: "Overdue" },
  won:          { variant: "success",   label: "Won" },
  lost:         { variant: "secondary", label: "Lost" },
  active:       { variant: "default",   label: "Active" },
  unassigned:   { variant: "outline",   label: "Unassigned" },
  converted:    { variant: "success",   label: "Converted" },
};

export function StatusBadge({ status }: { status: string }) {
  const config = STATUS_VARIANTS[status.toLowerCase()] ?? { variant: "outline", label: status };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
```

### 10.9 Date Formatting — Abbreviated Month (Locale-Safe)
- **Current issue:** Dates formatted as `10/5/2022` are ambiguous — a Pakistani field agent reads this as 10 May, while ISO standard is 5 October. Regional confusion causes incorrect installment date entries.
- **Standard:** All dates displayed in the UI use the `05 Oct 2026` format:

```tsx
// src/lib/format.ts
export function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "short",   // "Oct" — 3-letter abbreviation, unambiguous
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).format(new Date(date));
}

// Usage: formatDate(deal.createdAt) → "05 Oct 2026"
```
- **Never** display raw ISO strings (`2026-10-05T...`) or ambiguous numeric formats (`10/05/2026`) in the UI.

### 10.10 Primary Identifier Column — Bold Font Weight
- **Standard:** The first meaningful text column in a table (client name, deal policy number, company name, user full name) uses `font-semibold text-foreground` to establish a clear visual hierarchy. Supporting columns (email, phone, team) use the default `text-muted-foreground` weight.

```tsx
<TableCell className="font-semibold text-foreground">{deal.clientName}</TableCell>
<TableCell className="text-muted-foreground text-sm">{deal.policyNumber}</TableCell>
```

### 10.11 Search Input — Wide, Icon-Prefixed, Descriptive Placeholder
- **Current issue:** Search inputs are small, plain `<input>` elements with no icon and vague placeholders like "Search..." — users cannot immediately spot them or know what fields are searched.
- **Standard:**

```tsx
// src/components/ui/search-input.tsx
<div className="relative max-w-sm w-full">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
  <Input
    className="pl-9 rounded-lg border-border/60 focus:border-primary"
    placeholder="Search by client name, CNIC, or policy no."
    value={search}
    onChange={(e) => setSearch(e.target.value)}
  />
</div>
```
- Minimum width: `280px` / `max-w-sm`. Rounded corners (`rounded-lg`). Left-side magnifying glass icon always visible. Placeholder describes the searchable fields.

### 10.12 Selected Row Highlight — Full-Row Background Tint
- **Current issue:** Checked rows in bulk-action tables only change the checkbox state — no visual feedback across the row, making it impossible to verify which rows are selected at a glance.
- **Standard:** Apply `data-[state=selected]:bg-primary/8` to `<TableRow>` so the entire row gets a subtle primary-colored tint when its checkbox is checked:

```tsx
<TableRow
  data-state={selectedIds.has(row.id) ? "selected" : undefined}
  className="data-[state=selected]:bg-primary/8 cursor-pointer"
  onClick={() => toggleSelection(row.id)}
>
```

### 10.13 Bulk Action Bar — Distinct Pill Buttons
- **Current issue:** Bulk action controls (when rows are checked) appear as plain text links or inline text — they look like data, not actionable controls.
- **Standard:** Show a floating sticky action bar at the bottom of the table when `selectedIds.size > 0`:

```tsx
{selectedIds.size > 0 && (
  <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3
                  bg-background border border-border rounded-full px-4 py-2 shadow-lg">
    <span className="text-sm font-medium text-muted-foreground">
      {selectedIds.size} selected
    </span>
    <Button variant="outline" size="sm" className="rounded-full gap-1.5" onClick={handleBulkAssign}>
      <UserPlus className="h-3.5 w-3.5" /> Assign
    </Button>
    <Button variant="destructive" size="sm" className="rounded-full gap-1.5" onClick={handleBulkDelete}>
      <Trash2 className="h-3.5 w-3.5" /> Delete
    </Button>
    <Button variant="ghost" size="icon" className="rounded-full h-7 w-7" onClick={() => setSelectedIds(new Set())}>
      <X className="h-3.5 w-3.5" />
    </Button>
  </div>
)}
```

### 10.14 All Dropdowns — Searchable `<UserCombobox />` Pattern
*(Already documented in §4.8.)*
Every dropdown that lists users, teams, insurance companies, or lead sources must use the searchable `<Combobox>` pattern — not a plain `<Select>`. This applies to:
- User assignment dropdowns (DO assignment, Team Lead assignment, referral partner filter)
- Team filter dropdowns on the Permission Matrix page
- Insurance company & type selectors on Deal creation forms
- Lead source & deal stage selectors

---


## 11. Cloudflare R2 Object Storage & Automated Weekly DB Backups

To eliminate egress fees, bypass Vercel's 4.5 MB serverless payload limit for large PDFs/images/videos, and maintain off-site disaster recovery, all **media files (documents, images, videos)** and **automated weekly database backups** will live in **Cloudflare R2** (S3-compatible object storage).

### 11.1 Bucket Isolation & Key Architecture

Use **two separate private R2 buckets** with distinct API tokens (least-privilege isolation):

| Bucket Name | Purpose | Access Policy | Token Scope |
| :--- | :--- | :--- | :--- |
| `insurekar-media` | Deal documents, CNIC/vehicle images, inspection videos, underwriting docs, refund attachments, issued PDFs (§3.3) | **100% Private** (presigned URLs only) | App Read/Write (`Object Read & Write`) |
| `insurekar-db-backups` | Automated weekly `pg_dump` archives + SHA-256 checksums | **100% Private** (admin CLI/restore only) | Backup-only token (`Write` for CI, `Read` only for Admin restore) |

#### Deterministic Key Prefix Convention (`insurekar-media`)
```text
deals/{deal_id}/documents/{uuid}-{sanitized_filename}
deals/{deal_id}/media/images/{uuid}-{sanitized_filename}
deals/{deal_id}/media/videos/{uuid}-{sanitized_filename}
underwriting/{request_id}/{uuid}-{sanitized_filename}
refunds/{refund_id}/{uuid}-{sanitized_filename}         # Strictly gated by can_see_refund()
tickets/{ticket_id}/{uuid}-{sanitized_filename}
invoices/{invoice_id}/v{version}-{sha256_8}.pdf         # Immutable legal PDFs (§3.3)
```

> [!IMPORTANT]
> **Refund Attachment Isolation:** Per `AGENTS.md` rules, refund attachments must remain strictly permission-gated. Never serve refund files from a shared public prefix; every download URL is minted only after verifying `can_see_refund(refund_id, actor_id)` on the server.

---

### 11.2 Direct-to-R2 Presigned Upload & Download Flow (Docs, Images, Videos)

**Never proxy binary uploads or video streams through Next.js API routes or Server Actions** (Vercel serverless functions cap request bodies at 4.5 MB and will timeout on video uploads). Use **Presigned S3 URLs** via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`:

```mermaid
sequenceDiagram
    participant Browser as Client Browser
    participant Next as Next.js Server Action
    participant R2 as Cloudflare R2 (insurekar-media)
    participant DB as PostgreSQL (Drizzle)

    Browser->>Next: 1. Request upload URL (entityType, entityId, filename, mimeType, sizeBytes)
    Next->>Next: 2. Verify Clerk session + DB edit permission + MIME/size allowlist
    Next-->>Browser: 3. Return Presigned PUT URL (5 min TTL) + reserved r2_key
    Browser->>R2: 4. Direct PUT file/image/video to R2 (0 MB hits Next.js server)
    R2-->>Browser: 200 OK (ETag)
    Browser->>Next: 5. Confirm upload (r2_key, sizeBytes, sha256)
    Next->>DB: 6. INSERT metadata row (deal_documents / refund_documents / etc.)
```

#### File Validation & Limits (Enforced Before Minting Presigned URL)
* **Documents:** `.pdf`, `.docx`, `.xlsx`, `.csv` — max `25 MB`
* **Images:** `.jpg`, `.jpeg`, `.png`, `.webp` — max `15 MB`
* **Videos** (vehicle/claim inspections): `.mp4`, `.mov`, `.webm` — max `250 MB` (use multipart presigned upload for files `> 50 MB`)
* **Viewing / Downloading:** Server checks read permission (`isVisibleRow` / `can_see_refund`), then mints a short-lived **Presigned `GET` URL** (`60–300s` TTL) with `ResponseContentDisposition` (`inline` for previews, `attachment` for downloads).

---

### 11.3 Database Metadata & 30-Day Delayed R2 Purge
* Store `storage_provider` (`'r2' | 'supabase'`), `r2_bucket`, `r2_key`, `mime_type`, `size_bytes`, `sha256`, `deleted_at`, and `deleted_by` on `deal_documents`, `underwriting_documents`, `refund_documents`, `documents`, and `ticket_attachments`.
* **Delayed Purge (No Premature R2 Deletion):** When a user deletes a document, image, or video, set `deleted_at = NOW()` in PostgreSQL **without deleting the object from Cloudflare R2 immediately**. If an Admin restores the record within 30 days (Section 12), the file is instantly accessible again. Only after the 30-day retention window expires (or on explicit Admin permanent purge) does the scheduled cleanup job issue `DeleteObjectCommand` to R2.

---

### 11.4 Automated Weekly PostgreSQL Backup to Cloudflare R2

Because Vercel serverless functions do not ship the `pg_dump` binary and have execution time limits, run the weekly backup via a **scheduled GitHub Actions workflow** (`.github/workflows/weekly-db-backup.yml`) or a dedicated **Trigger.dev / Docker worker**:

```yaml
# .github/workflows/weekly-db-backup.yml
name: Weekly PostgreSQL Backup to Cloudflare R2
on:
  schedule:
    - cron: "0 2 * * 0" # Every Sunday at 02:00 UTC (07:00 PKT)
  workflow_dispatch:    # Allow manual trigger before risky migrations

jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - name: Install PostgreSQL 16 client & AWS CLI
        run: |
          sudo apt-get update && sudo apt-get install -y postgresql-client-16 awscli

      - name: Run pg_dump (Direct Connection Port 5432) & Checksum
        env:
          DATABASE_DIRECT_URL: ${{ secrets.DATABASE_DIRECT_URL }}
        run: |
          DATE=$(date -u +%Y-%m-%d)
          YEAR=$(date -u +%Y)
          MONTH=$(date -u +%m)
          FILE="insurekar-prod-${DATE}.dump"
          pg_dump "$DATABASE_DIRECT_URL" --format=custom --compress=9 --no-owner --no-privileges -f "$FILE"
          sha256sum "$FILE" > "${FILE}.sha256"
          echo "BACKUP_FILE=$FILE" >> $GITHUB_ENV
          echo "BACKUP_PREFIX=weekly/${YEAR}/${MONTH}" >> $GITHUB_ENV

      - name: Upload to Cloudflare R2
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.R2_BACKUP_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.R2_BACKUP_SECRET_ACCESS_KEY }}
          R2_ENDPOINT: ${{ secrets.R2_ENDPOINT }}
          R2_BACKUP_BUCKET: ${{ secrets.R2_BACKUP_BUCKET }}
        run: |
          aws s3 cp "$BACKUP_FILE" "s3://${R2_BACKUP_BUCKET}/${BACKUP_PREFIX}/${BACKUP_FILE}" --endpoint-url "$R2_ENDPOINT"
          aws s3 cp "${BACKUP_FILE}.sha256" "s3://${R2_BACKUP_BUCKET}/${BACKUP_PREFIX}/${BACKUP_FILE}.sha256" --endpoint-url "$R2_ENDPOINT"
```

#### Backup Governance & Retention
1. **Direct Port `5432` Only:** `pg_dump` must use `DATABASE_DIRECT_URL` (Port `5432`), never the PgBouncer transaction pooler (`6543`).
2. **R2 Lifecycle Rule:** Configure Cloudflare R2 bucket lifecycle on `insurekar-db-backups/weekly/` to retain backups for **180 days** (26 weeks) automatically.
3. **Failure Alerting:** Send an Admin notification / email on any workflow failure (`if: failure()`).
4. **Quarterly Restore Drill:** Test `pg_restore --clean --if-exists` against a scratch staging database to verify backup integrity.

---

### 11.5 Migrating Existing Files from Supabase Storage to R2
* Run a one-time backfill script (`scripts/migrate-storage-to-r2.ts`) during Phase 4:
  1. List all objects in Supabase Storage (`crm-documents` and the private refund bucket).
  2. Stream each object directly into `insurekar-media` on Cloudflare R2 and verify `sha256`.
  3. Update the corresponding `deal_documents`, `underwriting_documents`, and `refund_documents` rows with `storage_provider = 'r2'` and `r2_key`.
  4. Keep dual-read fallback (`storage_provider === 'supabase' ? supabaseSignedUrl() : r2PresignedGetUrl()`) until 100% of rows are verified.

### 11.6 Required Server-Only Environment Variables
```env
R2_ACCOUNT_ID=...
R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
R2_MEDIA_BUCKET=insurekar-media
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...

# Separate backup-scoped credentials (used in GitHub Actions / CI secrets only)
R2_BACKUP_BUCKET=insurekar-db-backups
R2_BACKUP_ACCESS_KEY_ID=...
R2_BACKUP_SECRET_ACCESS_KEY=...
```


---

## 12. Soft Delete, Instant Analytics Exclusion & 30-Day Trash Recovery

In the legacy system, deleting a deal, client, invoice, or document executes a hard SQL `DELETE`, making accidental deletions unrecoverable without restoring a database backup. In the Next.js architecture, **user-facing deletes are Soft Deletes** that:
1. **Instantly subtract** the deleted record from all dashboards, analytics, KPIs, and financial totals (`Won Business`, `Tagged Premium`, `Receivables`, `Pipeline Funnel`).
2. **Allow 1-click restoration** by Admin/Management from a **Trash / Deleted Items** screen within 30 days — instantly returning the exact values back to live analytics.

### 12.1 Schema Pattern (`deleted_at` + `deleted_by` + Cascade Token)

Add soft-delete tracking columns to all core business & media tables (`deals`, `clients`, `invoices`, `deal_installments`, `deal_documents`, `referral_leads`, `tasks`, `refund_documents`, `underwriting_documents`, `insurance_companies`):

```sql
ALTER TABLE deals
  ADD COLUMN deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN deleted_by UUID NULL REFERENCES profiles(id),
  ADD COLUMN delete_reason TEXT NULL;

-- Child tables also carry delete_batch_id so parent restore only restores
-- children that were deleted WITH that parent (never older manual deletes)
ALTER TABLE deal_installments
  ADD COLUMN deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN deleted_by UUID NULL REFERENCES profiles(id),
  ADD COLUMN delete_batch_id UUID NULL;

-- Partial index keeps active queries fast (ignores soft-deleted rows completely)
CREATE INDEX idx_deals_active_team ON deals (team_id, created_at DESC)
WHERE deleted_at IS NULL;

CREATE INDEX idx_deals_trash ON deals (deleted_at DESC)
WHERE deleted_at IS NOT NULL;
```

### 12.2 Instant Analytics & Financial Exclusion Guarantee

Every analytics query, Dashboard card, Drizzle DAL helper, and PostgreSQL reporting view **must enforce `deleted_at IS NULL`**:

* **Centralized DAL Guard:** In `src/db/queries/`, wrap all standard read helpers with `isNull(table.deletedAt)` so no screen or API route can accidentally include soft-deleted records.
* **Instant Subtraction:** As soon as `deleted_at = NOW()` commits inside a transaction and `revalidatePath('/dashboard')` / `revalidatePath('/analytics')` runs:
  * **Won Business, Tagged Premium, Gross Premium, Commissions, and Receivables** immediately drop by the deleted record's amount.
  * **Pipeline Funnel & Deal Counts** immediately decrement.
* **Instant Restoration:** When an Admin clicks **Restore** in `/admin/trash`, setting `deleted_at = NULL` immediately brings the record and its `delete_batch_id` children back into every dashboard and financial rollup with **zero manual recalculation**.

```typescript
// src/actions/soft-delete.ts (Simplified pattern)
export async function softDeleteDeal(dealId: string, reason?: string) {
  const session = await assertCanDeleteDeal(dealId);
  const batchId = crypto.randomUUID();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(deals)
      .set({ deletedAt: now, deletedBy: session.profileId, deleteReason: reason ?? null })
      .where(and(eq(deals.id, dealId), isNull(deals.deletedAt)));

    // Cascade soft-delete only to currently active children using shared batchId
    await tx
      .update(dealInstallments)
      .set({ deletedAt: now, deletedBy: session.profileId, deleteBatchId: batchId })
      .where(and(eq(dealInstallments.dealId, dealId), isNull(dealInstallments.deletedAt)));

    await tx
      .update(dealDocuments)
      .set({ deletedAt: now, deletedBy: session.profileId, deleteBatchId: batchId })
      .where(and(eq(dealDocuments.dealId, dealId), isNull(dealDocuments.deletedAt)));

    await writeAuditEvent(tx, {
      actorId: session.profileId,
      entityType: "deal",
      entityId: dealId,
      action: "soft_delete",
      reason,
      metadata: { batchId },
    });
  });

  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/deals");
}
```

### 12.3 Admin Trash Bin (`/admin/trash`) & 30-Day Auto-Purge
* **Visibility:** Only **Admin** (and optionally **Management** for read-only audit) can open `/admin/trash`. DOs and Team Leads cannot see or restore deleted items directly (preventing silent tampering).
* **Restore Action:** Restores the parent row (`deleted_at = NULL`) and only child rows matching `delete_batch_id` — preventing accidental resurrection of documents or installments that were intentionally deleted earlier.
* **30-Day Retention & R2 Cleanup:** A weekly/nightly `pg_cron` or Trigger.dev job finds rows where `deleted_at < NOW() - INTERVAL '30 days'`:
  1. Deletes any linked media objects (`deal_documents`, `refund_documents`, etc.) from Cloudflare R2 (`insurekar-media`).
  2. Permanently purges the expired rows from PostgreSQL (while keeping the immutable `audit_events` row for compliance).
