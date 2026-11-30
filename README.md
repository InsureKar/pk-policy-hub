# Insurekar BMS (Brokerage Management System)

Enterprise role-based CRM/ERP for insurance brokerage operations in Pakistan — built with **Next.js 15 (App Router)**, **Drizzle ORM**, **PostgreSQL (Supabase)**, **Clerk Headless Auth**, and **Cloudflare R2**.

---

## Project Overview

Insurekar BMS manages the complete insurance brokerage sales-to-finance lifecycle:

- **Sales & Pipeline** — Client profiles (individual/corporate), deals, pipeline stages, renewal tracking, and deal documents.
- **Referral Leads Engine** — Bulk CSV/XLSX lead ingestion with deduplication, Referral Partner filtering (Admin/Management), two-tier hierarchical delegation (Admin/Management → Team Lead → subordinate DO), and 1-click conversion to Client.
- **Financial & Pricing Precision** — Gross/net premium, commission & marketing-budget calculations, immutable `base_percentage` snapshots, and `Decimal.js` Won vs. Tagged parity.
- **Operations & Accounts** — Travel postings (with >45% commission approval flags), underwriting, refunds, receivables, payables, installments, invoices, and finance reports.

---

## 4-Tier Role-Based Access Control (RBAC)

| Role | Access & Permissions |
| :--- | :--- |
| **Admin** (`admin`) | Full access: create/edit/delete users, teams, insurance companies, insurance types, deal stages, lead sources; access all dashboards/reports; manage permissions. |
| **Management** (`management`) | View all dashboards, reports, deals, team performance, income analytics, export reports, bulk-upload & assign referral leads to Team Leads. **Cannot delete master data.** |
| **Team Lead** (`team_lead`) | View only their assigned team, manage subordinate DOs, view team deals/dashboard, track team performance, and assign team referral leads to DOs. |
| **DO / Sales Agent** (`do`) | Create clients, create deals, update stages, upload documents, view only their own clients, deals, and assigned referral leads. |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, React Server Components, Server Actions) |
| **UI & Styling** | React 19, Tailwind CSS 4, shadcn/ui (Radix), `cmdk` (`SearchableSelect`), Lucide Icons |
| **Authentication** | Clerk (`@clerk/nextjs`) Headless Custom Flow + Svix Webhook Sync |
| **Database & ORM** | PostgreSQL (Supabase Pooler) + Drizzle ORM (`src/db/`) |
| **Financial Math** | `decimal.js` + Zod strict string currency validation |
| **Object Storage** | Cloudflare R2 (policy documents, refund attachments, archived PDFs) |
| **Testing** | Vitest (`npx vitest run`) & TypeScript (`npx tsc --noEmit`) |

---

## Local Development

### Prerequisites
- **Node.js 20+** and **npm**
- A **PostgreSQL / Supabase** database
- A **Clerk** application (Free Tier supports up to 10,000 MAUs with Headless API)
- A **Cloudflare R2** bucket (for document storage)

### 1. Install Dependencies
```powershell
npm install --ignore-scripts
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (gitignored) and fill in your credentials:
- `DATABASE_URL` (Transaction Pooler port `6543`) & `DIRECT_URL` (Direct port `5432`)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`

### 3. Apply Database Migrations
Apply SQL migrations in `drizzle/migrations/` (including `0011_referral_leads_and_attribution_indexes.sql`) to your PostgreSQL database.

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
