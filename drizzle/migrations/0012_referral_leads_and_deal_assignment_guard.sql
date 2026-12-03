CREATE TABLE public.referral_persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text, email text, cnic text, city text, notes text,
  linked_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX referral_persons_linked_idx ON public.referral_persons(linked_user_id);

CREATE TABLE public.referral_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_person_id uuid NOT NULL REFERENCES public.referral_persons(id) ON DELETE RESTRICT,
  lead_name text NOT NULL,
  phone text, email text, product text, city text, notes text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','converted','lost')),
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by uuid, assigned_at timestamptz,
  uploaded_by uuid DEFAULT auth.uid(),
  upload_batch text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX referral_leads_person_idx ON public.referral_leads(referral_person_id);
CREATE INDEX referral_leads_assigned_idx ON public.referral_leads(assigned_to);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.referral_persons TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.referral_leads TO authenticated;
GRANT ALL ON public.referral_persons TO service_role;
GRANT ALL ON public.referral_leads TO service_role;
ALTER TABLE public.referral_persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_leads ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_referral_manager() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'management')
$$;
CREATE OR REPLACE FUNCTION public.is_my_referral(_p uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.referral_persons WHERE id = _p AND linked_user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_referral_manager() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_my_referral(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_referral_manager() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_my_referral(uuid) TO authenticated, service_role;

CREATE POLICY referral_persons_select ON public.referral_persons FOR SELECT TO authenticated
  USING ((select public.is_referral_manager()) OR linked_user_id = (select auth.uid())
    OR id IN (SELECT referral_person_id FROM public.referral_leads));
CREATE POLICY referral_persons_insert ON public.referral_persons FOR INSERT TO authenticated
  WITH CHECK ((select public.is_referral_manager()));
CREATE POLICY referral_persons_update ON public.referral_persons FOR UPDATE TO authenticated
  USING ((select public.is_referral_manager())) WITH CHECK ((select public.is_referral_manager()));
CREATE POLICY referral_persons_delete ON public.referral_persons FOR DELETE TO authenticated
  USING ((select public.is_referral_manager()));

CREATE POLICY referral_leads_select ON public.referral_leads FOR SELECT TO authenticated
  USING ((select public.is_referral_manager()) OR public.is_my_referral(referral_person_id)
    OR assigned_to = (select auth.uid()) OR public.is_team_lead_of(assigned_to));
CREATE POLICY referral_leads_insert ON public.referral_leads FOR INSERT TO authenticated
  WITH CHECK ((select public.is_referral_manager()));
CREATE POLICY referral_leads_update ON public.referral_leads FOR UPDATE TO authenticated
  USING ((select public.is_referral_manager()) OR public.is_my_referral(referral_person_id))
  WITH CHECK ((select public.is_referral_manager()) OR public.is_my_referral(referral_person_id));
CREATE POLICY referral_leads_delete ON public.referral_leads FOR DELETE TO authenticated
  USING ((select public.is_referral_manager()));

CREATE OR REPLACE FUNCTION public.tg_referral_leads_before() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.uploaded_by := COALESCE(auth.uid(), NEW.uploaded_by);
    IF NEW.assigned_to IS NOT NULL THEN NEW.assigned_by := auth.uid(); NEW.assigned_at := now(); END IF;
  ELSE
    IF auth.uid() IS NOT NULL AND NOT public.is_referral_manager() THEN
      IF (NEW.referral_person_id, NEW.lead_name, NEW.phone, NEW.email, NEW.product, NEW.city, NEW.uploaded_by, NEW.upload_batch, NEW.created_at)
         IS DISTINCT FROM (OLD.referral_person_id, OLD.lead_name, OLD.phone, OLD.email, OLD.product, OLD.city, OLD.uploaded_by, OLD.upload_batch, OLD.created_at) THEN
        RAISE EXCEPTION 'Referral users may only change assignment, status and notes.' USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.uploaded_by := OLD.uploaded_by;
    IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
      NEW.assigned_by := auth.uid(); NEW.assigned_at := now();
    ELSE
      NEW.assigned_by := OLD.assigned_by; NEW.assigned_at := OLD.assigned_at;
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER referral_leads_before BEFORE INSERT OR UPDATE ON public.referral_leads
  FOR EACH ROW EXECUTE FUNCTION public.tg_referral_leads_before();
CREATE TRIGGER referral_persons_updated BEFORE UPDATE ON public.referral_persons
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Deal edits: never clear the assignee; DOs keep their own; Team Leads stay within their team.
CREATE OR REPLACE FUNCTION public.tg_deals_assignment_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF NEW.assigned_do_id IS NULL AND OLD.assigned_do_id IS NOT NULL THEN
    NEW.assigned_do_id := OLD.assigned_do_id;
  END IF;
  IF uid IS NULL OR NEW.assigned_do_id IS NOT DISTINCT FROM OLD.assigned_do_id
     OR public.has_role(uid,'admin') OR public.has_role(uid,'management') THEN
    RETURN NEW;
  END IF;
  IF public.has_role(uid,'team_lead') AND public.is_team_lead_of(NEW.assigned_do_id) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'You cannot assign this deal to that user.' USING ERRCODE = '42501';
END $$;
REVOKE EXECUTE ON FUNCTION public.tg_deals_assignment_guard() FROM public, anon, authenticated;
CREATE TRIGGER deals_assignment_guard BEFORE UPDATE OF assigned_do_id ON public.deals
  FOR EACH ROW EXECUTE FUNCTION public.tg_deals_assignment_guard();