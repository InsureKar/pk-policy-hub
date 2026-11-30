-- =============================================================================
-- Migration 0011: Clerk Identity Mapping, Referral Leads & Attribution Indexes
-- =============================================================================
-- Safe, idempotent migration. Does NOT drop or alter existing triggers/RLS.

-- 1. Bridge Clerk Headless Auth User ID (`user_2...`) to internal `profiles.id`
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS clerk_user_id text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_clerk_user_id
  ON public.profiles (clerk_user_id)
  WHERE clerk_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_team_id
  ON public.profiles (team_id);

-- 2. Attribution & High-Volume Scalability Indexes (Bug #1 Fix & Dashboard Speed)
CREATE INDEX IF NOT EXISTS idx_deals_team_created
  ON public.deals (team_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deals_assigned_do_created
  ON public.deals (assigned_do_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deals_team_lead_created
  ON public.deals (team_lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deals_client_stage
  ON public.deals (client_id, stage_id);

CREATE INDEX IF NOT EXISTS idx_deals_lead_source
  ON public.deals (source_id);

CREATE INDEX IF NOT EXISTS idx_deals_insurance_company
  ON public.deals (insurance_company_id);

CREATE INDEX IF NOT EXISTS idx_deals_insurance_type
  ON public.deals (insurance_type_id);

CREATE INDEX IF NOT EXISTS idx_deal_installments_deal_status_due
  ON public.deal_installments (deal_id, payment_status, due_date ASC);

CREATE INDEX IF NOT EXISTS idx_deal_installments_pending
  ON public.deal_installments (due_date ASC)
  WHERE payment_status IN ('pending', 'partial', 'overdue');

-- 3. Referral Leads Enum, Batches & Hierarchical Delegation Table
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'referral_lead_status') THEN
    CREATE TYPE public.referral_lead_status AS ENUM (
      'unassigned',
      'assigned_to_team',
      'assigned_to_do',
      'converted',
      'discarded'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.lead_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_number varchar(64) NOT NULL UNIQUE,
  uploaded_by text NOT NULL,
  total_records integer NOT NULL DEFAULT 0,
  valid_records integer NOT NULL DEFAULT 0,
  failed_records integer NOT NULL DEFAULT 0,
  file_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES public.lead_batches(id) ON DELETE SET NULL,
  referral_partner_name varchar(255) NOT NULL,
  client_name varchar(255) NOT NULL,
  phone varchar(50) NOT NULL,
  email varchar(255),
  national_id_cnic varchar(50),
  insurance_type_id uuid REFERENCES public.insurance_types(id) ON DELETE SET NULL,
  estimated_premium numeric(14, 2),
  notes text,
  status public.referral_lead_status NOT NULL DEFAULT 'unassigned',
  assigned_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  assigned_team_lead_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_do_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by_admin_id text,
  assigned_by_tl_id text,
  assigned_at timestamptz,
  converted_client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  converted_deal_id uuid REFERENCES public.deals(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_leads_partner_status
  ON public.referral_leads (referral_partner_name, status);

CREATE INDEX IF NOT EXISTS idx_referral_leads_team_lead
  ON public.referral_leads (assigned_team_lead_id, status);

CREATE INDEX IF NOT EXISTS idx_referral_leads_assigned_do
  ON public.referral_leads (assigned_do_id, status);

CREATE INDEX IF NOT EXISTS idx_referral_leads_phone
  ON public.referral_leads (phone);

CREATE INDEX IF NOT EXISTS idx_referral_leads_cnic
  ON public.referral_leads (national_id_cnic)
  WHERE national_id_cnic IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_referral_leads_batch
  ON public.referral_leads (batch_id);
