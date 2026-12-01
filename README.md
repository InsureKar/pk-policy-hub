# Insurekar BMS (Brokerage Management System)

Enterprise role-based CRM/ERP for insurance brokerage operations in Pakistan — built with **Next.js 15 (App Router)**, **Drizzle ORM**, **PostgreSQL (Supabase)**, **Clerk Headless Auth**, and **Cloudflare R2**.

---

## Project Overview

Insurekar BMS manages the complete insurance brokerage sales-to-finance lifecycle:

- **Sales & Pipeline** — Client profiles (individual/corporate), deals, pipeline stages, renewal tracking, and deal documents.
- **Referral Leads Engine** — Bulk CSV/XLSX lead ingestion with deduplication, Referral Partner filtering (Admin/Management), two-tier hierarchical delegation (Admin/Management → Team Lead → subordinate DO), and 1-click conversion to Client.
- **Financial & Pricing Precision** — Gross/net premium, commission & marketing-budget calculations, immutable `base_percentage` snapshots, and `Decimal.js` Won vs. Tagged parity (`0.00` variance).
- **Operations & Accounts** — Travel postings (with `>45%` commission approval flags), underwriting, permission-gated refunds, receivables, payables, installments, invoices, and finance reports.

---

## 4-Tier Role-Based Access Control (RBAC)

| Role | Access & Permissions |
| :--- | :--- |
| **Admin** (`admin`) | Full access: create/edit/delete users, teams, insurance companies, insurance types, deal stages, lead sources; access all dashboards/reports; manage permissions & trash recovery. |
| **Management** (`management`) | View all dashboards, reports, deals, team performance, income analytics, export reports, bulk-upload & assign referral leads to Team Leads. **Cannot delete master data.** |
| **Team Lead** (`team_lead`) | View only their assigned team, manage subordinate DOs, view team deals/dashboard, track team performance, and assign team referral leads to DOs. |
| **DO / Sales Agent** (`do`) | Create clients, create deals, update stages, upload documents, view only their own clients, deals, and assigned referral leads. |

> **Core Invariants (`AGENTS.md`):**
> - **DO vs. Team Lead Attribution:** `assigned_do_id` (direct producer) and `team_lead_id` (supervisory branch) are strictly separated via `src/lib/services/production-attribution.service.ts`.
> - **Won vs. Tagged Parity:** All financial aggregations run through `Decimal.js` in `src/lib/services/financial-metrics.service.ts`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, React Server Components, Server Actions) |
| **UI & Styling** | React 19, Tailwind CSS 4, shadcn/ui (Radix), `cmdk` (`SearchableSelect`), Lucide Icons |
| **Authentication** | Clerk (`@clerk/nextjs`) Headless Custom Flow + Svix Webhook Sync (`src/app/api/webhooks/clerk`) |
| **Database & ORM** | PostgreSQL (Supabase Transaction Pooler `6543`) + Drizzle ORM (`src/db/`) |
| **Financial Math** | `decimal.js` + Zod strict input validation |
| **Object Storage & Backups** | Cloudflare R2 (media/documents/videos via presigned URLs + automated weekly `pg_dump` backups) |
| **Testing & Typecheck** | Vitest (`npm test`) & TypeScript (`npx tsc --noEmit`) |

---

## System & Directory Structure

```text
├── .github/
│   └── workflows/
│       └── weekly-db-backup.yml          # Sunday 02:00 UTC (07:00 PKT) pg_dump -> Cloudflare R2
├── docs/
│   ├── NEXTJS_MIGRATION_AND_CLEANUP_PLAN.md  # Full 12-section enterprise architecture blueprint
│   ├── CODEBASE_OVERVIEW.md
│   ├── DATABASE_OVERVIEW.md
│   ├── DATABASE_RELATIONSHIPS.md
│   ├── DATABASE_SCHEMA.md
│   ├── ENV_REVIEW.md
│   └── HOSTING_VERCEL.md
├── drizzle/
│   ├── schema.ts
│   └── migrations/                       # Idempotent SQL migrations (0000..0012+)
│       ├── 0011_referral_leads_and_attribution_indexes.sql
│       └── 0012_best_practices_soft_delete_views_trgm.sql
└── src/
    ├── actions/                          # Tier 2: Mutating Server Actions (Zod + safeActionHandler)
    │   ├── clients.actions.ts
    │   ├── deals.actions.ts
    │   ├── leads.actions.ts
    │   └── master-data.actions.ts
    ├── app/                              # Tier 1: Next.js 15 App Router Pages & API Routes
    │   ├── (auth)/sign-in/               # Headless Clerk sign-in
    │   ├── (dashboard)/                  # Protected RSC routes (dashboard, deals, clients, leads,
    │   │                                 # analytics, accounts, operations, pipeline, renewals,
    │   │                                 # master, permissions, teams, users, tickets, tasks, etc.)
    │   └── api/webhooks/clerk/           # Svix webhook profile sync
    ├── components/
    │   ├── ui/                           # Base primitives (tabs, table, badge, button, input, etc.)
    │   ├── shared/                       # SearchableSelect, StatusBadge, TableControls (SortableHead,
    │   │                                 # SearchInput, BulkActionBar)
    │   ├── layout/                       # NextAppShell
    │   ├── deals/, clients/, leads/,     # Domain client components
    │   │   dashboard/, admin/
    ├── db/                               # Tier 4: Drizzle ORM & Data Access Layer (DAL)
    │   ├── index.ts                      # Pooled pgClient (prepare: false) + withScopedTransaction()
    │   ├── schema/                       # auth, clients, deals, enums, leads, master, relations
    │   └── queries/                      # Explicit-column DAL (deals, clients, analytics)
    └── lib/
        ├── rbac.ts                       # DB-verified 4-tier RBAC & ServerVisibilityScope
        ├── safe-action.ts                # safeActionHandler() & fetchWithTimeout()
        ├── format.ts                     # fmtPKR, fmtNum, fmtPct, fmtDate (PKT abbreviated)
        └── services/                     # Tier 3: Pure domain logic (financial-metrics,
                                          # production-attribution, referral-lead) + Vitest suites
```

---

## Engineering & Best Practices Architecture

### 1. API Resilience (Eliminating "API Killers")
- **Sanitized Errors:** All Server Actions wrap execution in `safeActionHandler()` (`src/lib/safe-action.ts`), mapping Postgres error codes (`23505`, `42501`, `23503`) to clean user messages and logging full diagnostics server-side with a correlation ID.
- **Strict Timeouts:** External HTTP calls use `fetchWithTimeout()` (`AbortSignal.timeout`), and scoped DB transactions enforce `SET LOCAL statement_timeout = '10s'` and `SET LOCAL lock_timeout = '3s'` (`src/db/index.ts`).
- **Fail-Fast Validation:** Every mutation validates inputs with Zod schemas before touching PostgreSQL.
- **4-Tier Layered Architecture:** Presentation (`src/app/`, `src/components/`) → Actions (`src/actions/`) → Domain Services (`src/lib/services/`) → Data Access Layer (`src/db/queries/`).

### 2. PostgreSQL & Data Access Layer (DAL) Standards
- **Transaction Pooler Safety:** `prepare: false` configured in `src/db/index.ts` for Supavisor/PgBouncer port `6543`.
- **No `SELECT *` / No JS Rollups:** `src/db/queries/` uses explicit column projections, SQL `leftJoin`s, `COUNT(*)` via `count()`, and DB-side `SUM` + `GROUP BY` aggregations (`analytics.queries.ts`).
- **Keyset Cursor Pagination:** High-volume lists (`deals.queries.ts`, `clients.queries.ts`) paginate via composite `(created_at DESC, id DESC)` cursors rather than `OFFSET`.
- **Indexes & Extensions (`0012`):** `pg_trgm` (`clients.search_text` GIN trigram index + `deals.policy_number` GIN index), `pgcrypto`, compound B-tree indexes, and partial indexes (`WHERE deleted_at IS NULL`, pending installments).
- **Filtered Views & DB Auth:** `public.active_deals` view secured with `security_invoker = true`, UTC timestamp trigger helper `set_updated_at_utc()`, and isolated DB authorization helper `can_edit_deal()`.
- **Defense-in-Depth:** Every query injects explicit `WHERE` visibility predicates (`buildDealScopeWhere`, `buildClientScopeWhere`) alongside PostgreSQL RLS — never relying on RLS alone.
- **Safe Migrations:** **Never run `drizzle-kit push`** against a live/seeded database with custom triggers, RLS policies, and RPCs. Author idempotent SQL migrations in `drizzle/migrations/`.

### 3. Soft Delete & Instant Analytics Exclusion
- Core tables (`deals`, `clients`, `deal_installments`, `deal_documents`, `referral_leads`) support `deleted_at`, `deleted_by`, and `delete_batch_id` (`0012`).
- All DAL queries, `active_deals` views, and analytics aggregations filter `WHERE deleted_at IS NULL` so soft-deleted records are **instantly excluded** from KPIs and totals until restored.

### 4. Cloudflare R2 Media Storage & Weekly Automated DB Backups
- **Media (Docs, Images, Videos):** Uses direct-to-R2 presigned `PUT`/`GET` URLs (`insurekar-media` bucket) with a 30-day delayed purge window aligned with soft-delete recovery.
- **Automated Weekly DB Backups:** [`.github/workflows/weekly-db-backup.yml`](.github/workflows/weekly-db-backup.yml) runs every Sunday at `02:00 UTC` (`07:00 PKT`) via direct port `5432` (`DATABASE_DIRECT_URL`), creating a compressed `pg_dump` + `.sha256` checksum and uploading it to the private `insurekar-db-backups` R2 bucket.

### 5. UI/UX Standards
- **Navigation & Tables:** Underline tabs with badge counters (`src/components/ui/tabs.tsx`), soft header fill (`bg-muted/50`), light `border-border/50` dividers, generous `px-4 py-3` row padding (`src/components/ui/table.tsx`), primary-blue sortable column arrows (`SortableHead`), right-aligned `tabular-nums` currency, semantic pill status chips (`StatusBadge`), bold primary identifiers, icon-only row actions with tooltips, wide `SearchInput`, full-row selection tint (`data-[state=selected]:bg-primary/10`), and floating pill `BulkActionBar` (`src/components/shared/TableControls.tsx`).
- **Locale-Safe Dates:** `fmtDate` (`src/lib/format.ts`) formats all dates as `05 Oct 2026` in `Asia/Karachi` (PKT).
- **Searchable Dropdowns:** All dynamic database selectors use `SearchableSelect` (`src/components/shared/SearchableSelect.tsx`).

---

## Local Development

### Prerequisites
- **Node.js 20+** and **npm**
- A **PostgreSQL / Supabase** database
- A **Clerk** application (Free Tier supports up to 10,000 MAUs with Headless API)
- A **Cloudflare R2** account & buckets (`insurekar-media`, `insurekar-db-backups`)

### 1. Install Dependencies
```powershell
npm install --no-audit --no-fund
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (gitignored) and fill in your credentials:
- `DATABASE_URL` (Transaction Pooler port `6543`) & `DIRECT_URL` (Direct port `5432`)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`

### 3. Apply Database Migrations
Apply SQL migrations in `drizzle/migrations/` (including `0011_referral_leads_and_attribution_indexes.sql` and `0012_best_practices_soft_delete_views_trgm.sql`) to your PostgreSQL database before starting the Next.js server.

### 4. Run Commands
```powershell
# Start Next.js 15 development server (port 8080)
npm run dev

# Build for production
npm run build

# Run unit tests
npm test

# Typecheck
npx tsc --noEmit
```
