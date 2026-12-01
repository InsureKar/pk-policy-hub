-- =============================================================================
-- Migration 0012: Soft Delete, Partial Indexes, Filtered Views, Trigram Search,
--                 UTC Trigger Helper & DB Authorization Functions
-- =============================================================================
-- 100% additive & idempotent. Safe to run alongside live production (`main`).
-- Does NOT drop or alter existing columns, enums, triggers, or RLS policies.

-- 1. Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Soft-Delete Tracking Columns (Instant Analytics Exclusion + 30-Day Restore)
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NULL;

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NULL;

ALTER TABLE public.deal_installments
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_batch_id UUID NULL;

ALTER TABLE public.deal_documents
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_batch_id UUID NULL,
  ADD COLUMN IF NOT EXISTS storage_provider TEXT NOT NULL DEFAULT 'supabase'
    CHECK (storage_provider IN ('supabase', 'r2')),
  ADD COLUMN IF NOT EXISTS r2_bucket TEXT NULL,
  ADD COLUMN IF NOT EXISTS r2_key TEXT NULL;

ALTER TABLE public.referral_leads
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3. Partial Indexes (Keep Active Queries Fast & Trash Queries Isolated)
CREATE INDEX IF NOT EXISTS idx_deals_active_team_created
  ON public.deals (team_id, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_deals_trash_deleted_at
  ON public.deals (deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_clients_active_created
  ON public.clients (created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_deal_installments_active_pending
  ON public.deal_installments (deal_id, due_date ASC)
  WHERE deleted_at IS NULL AND payment_status IN ('pending', 'partial', 'overdue');

-- 4. Trigram / GIN Search Indexes (Generated search_text Column)
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS search_text TEXT GENERATED ALWAYS AS (
    coalesce(company_name, '') || ' ' ||
    coalesce(full_name, '') || ' ' ||
    coalesce(cnic, '') || ' ' ||
    coalesce(phone, '')
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_clients_search_trgm
  ON public.clients USING gin (search_text gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_deals_policy_no_trgm
  ON public.deals USING gin (policy_number gin_trgm_ops)
  WHERE policy_number IS NOT NULL;

-- 5. Filtered View for Active (Non-Deleted) Deals Secured via RLS (security_invoker)
CREATE OR REPLACE VIEW public.active_deals AS
  SELECT *
  FROM public.deals
  WHERE deleted_at IS NULL;

ALTER VIEW public.active_deals SET (security_invoker = true);

-- 6. UTC-Safe Timestamp Trigger Function
CREATE OR REPLACE FUNCTION public.set_updated_at_utc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 7. Isolated DB-Layer Authorization Helper (Defense-in-Depth)
CREATE OR REPLACE FUNCTION public.can_edit_deal(
  p_deal_id UUID,
  p_actor_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.deals d
    LEFT JOIN public.user_roles ur ON ur.user_id = p_actor_id
    WHERE d.id = p_deal_id
      AND d.deleted_at IS NULL
      AND (
        ur.role IN ('admin', 'management')
        OR d.assigned_do_id = p_actor_id
        OR d.team_lead_id = p_actor_id
      )
  );
$$;
