# Insurekar BMS — Product & Migration Roadmap

## Next.js 15 Enterprise Migration (Completed Phases 1–5)

### Phase 1: Branch Isolation, Environment & Legacy Cleanup
- [x] Isolated development on dedicated `nextjs-migration-cleanup` branch.
- [x] Configured gitignored `.env.local` and updated `.env.example` for Supabase, Clerk, and Cloudflare R2.
- [x] Removed Vite, TanStack Start, Nitro, Wrangler, and Bun configurations while preserving `docs/`.

### Phase 2: Database Schemas & Drizzle ORM Baseline
- [x] Configured pooled PostgreSQL client (`src/db/index.ts`) with `prepare: false` for PgBouncer/Supavisor transaction pooling and per-transaction `statement_timeout` / `lock_timeout`.
- [x] Defined modular Drizzle ORM schemas (`src/db/schema/`: `enums`, `auth`, `master`, `clients`, `deals`, `leads`, `relations`).
- [x] Authored idempotent SQL migration `0011_referral_leads_and_attribution_indexes.sql` adding `profiles.clerk_user_id`, `lead_batches`, `referral_leads`, and performance indexes.

### Phase 3: Next.js 15 App Router, Headless Clerk RBAC & SearchableSelect
- [x] Configured Next.js 15 App Router (`next.config.ts`, `src/app/layout.tsx`, `src/middleware.ts`).
- [x] Built pixel-identical custom login UI (`src/app/(auth)/sign-in/page.tsx`) powered by Clerk Headless API + Svix webhook sync (`/api/webhooks/clerk`).
- [x] Implemented 4-tier server RBAC guards (`src/lib/rbac.ts`), including `assertCanDeleteMasterData()` blocking Management from deleting master data.
- [x] Built reusable `SearchableSelect` (`src/components/shared/SearchableSelect.tsx`) for all dynamic database dropdowns with zero visual regression.

### Phase 4: Bug Fixes & Core Domain Migration
- [x] **Bug #1 Fix:** Separated direct DO production (`assigned_do_id`) from Team Lead supervision (`team_lead_id`) via `buildProductionFilter()` and `matchesProductionScope()` (verified by unit tests).
- [x] **Bug #2 Fix:** Reconciled Won Business and Tagged Business via `Decimal.js` in `computeUnifiedFinancialMetrics()` (verified by zero-variance unit tests).
- [x] Created Server Actions for Master Data, Clients (delta-only updates), and Deals (idempotent `submission_key` + `base_percentage` snapshot).
- [x] Ported `NextAppShell`, `/dashboard`, `/deals`, and `/clients` with `SearchableSelect` filters.

### Phase 5: Referral Leads Module (Bulk Upload & Two-Tier Delegation)
- [x] Created `referral-lead.service.ts` with Pakistani phone normalization, Zod validation, and batch deduplication (verified by unit tests).
- [x] Built `/leads/referral/upload` for Admin & Management bulk CSV/XLSX ingestion.
- [x] Built `/leads/referral` with Referral Partner Name filtering (Admin/Management), Tier-1 assignment to Team Leads, Tier-2 assignment by Team Leads to subordinate DOs, and DO 1-click conversion to Client.

---

## Upcoming Phases

### Phase 6: Remaining Modules Port (Accounts, Operations, Master Data, Service Desk)
- [ ] Port `/deals/new` and `/deals/[id]` (idempotent submission + deal record editor + instalments).
- [ ] Port `/accounts/*` (Invoices, Receivables, Payables, Installments, Payments, Tax, B2B).
- [ ] Port `/operations/*` (Travel Postings with >45% approval flag, Underwriting, Refunds, Payroll, Performance).
- [ ] Port `/admin/*`, `/master`, `/users`, `/teams`, `/permissions`, `/targets`, and `/tickets/*`.

### Phase 7: Post-Cutover Domain Upgrades
- [ ] Immutable double-entry general ledger (`journal_entries` + `ledger_lines`).
- [ ] Cloudflare R2 immutable PDF archival for Debit Notes & Tax Invoices (`@react-pdf/renderer`).
- [ ] Automated nightly zero-variance parity verification across 100% of production policies.

---

## Preserved Production Capabilities (Core Invariants)
- [x] **Deals Excel Export:** Admin-only all-date, month, and creation-date-range exports.
- [x] **Dashboard Filters:** Period and DO selection shared consistently across dashboard cards.
- [x] **Refund Documents:** Private bucket storage and permission-gated refund remarks/attachments.
- [x] **Travel Posting Status:** Private Admin/Management Sent/Unsent tracking and >45% commission approval flags.
- [x] **Deal Save Protection:** Synchronous submission guards and atomic `submission_key` idempotency.
