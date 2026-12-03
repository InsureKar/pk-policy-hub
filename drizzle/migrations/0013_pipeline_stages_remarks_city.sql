UPDATE public.deal_stages SET name='Created', sort_order=10 WHERE id='39eb246b-30ca-401c-af4f-af5a2f0d84ae';
UPDATE public.deal_stages SET name='Quote Sent', sort_order=70 WHERE id='e7718ffa-afb4-448c-b912-5bab4ce717ee';
UPDATE public.deal_stages SET sort_order=90 WHERE id='0c511768-e024-4afb-ae2f-04ab684ee558';
UPDATE public.deal_stages SET sort_order=112 WHERE id='602c16b9-d503-47d6-b0bf-b5cf135c03ea';
UPDATE public.deal_stages SET sort_order=114 WHERE id='7223bdc4-94f5-405e-8064-ca0327efed63';
UPDATE public.deal_stages SET sort_order=116 WHERE id='5109c277-d5ca-4e08-9c73-f81963aa2710';
UPDATE public.deal_stages SET sort_order=120 WHERE id='2fd9476d-20e7-48a1-a5ac-94119fc9af23';
UPDATE public.deal_stages SET name='Lost with Reason', sort_order=150 WHERE id='63a1d9f5-e861-48ba-8c71-a8127c356cc2';
INSERT INTO public.deal_stages (name, sort_order, is_won, is_lost)
SELECT v.name, v.so, false, false FROM (VALUES
  ('Not Answered',20),('Contact Established',30),('Follow-up for Meeting',40),('Follow-up for Data',50),
  ('Data Received',60),('Tentative Quote',80),('Verbal Approval',100),('Written Approval',110),
  ('Junk',130),('On Hold',140)) v(name, so)
WHERE NOT EXISTS (SELECT 1 FROM public.deal_stages s WHERE s.name = v.name);

ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS lost_reason text;

CREATE OR REPLACE FUNCTION public.tg_deals_lost_reason() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.stage_id IS DISTINCT FROM (CASE WHEN TG_OP='UPDATE' THEN OLD.stage_id END)
     AND EXISTS (SELECT 1 FROM public.deal_stages WHERE id = NEW.stage_id AND name = 'Lost with Reason')
     AND COALESCE(btrim(NEW.lost_reason),'') = '' THEN
    RAISE EXCEPTION 'A reason is required to move a deal to Lost with Reason.' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER deals_lost_reason BEFORE INSERT OR UPDATE OF stage_id ON public.deals
  FOR EACH ROW EXECUTE FUNCTION public.tg_deals_lost_reason();

CREATE TABLE public.deal_stage_remarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  stage_id uuid REFERENCES public.deal_stages(id) ON DELETE SET NULL,
  remark text NOT NULL CHECK (btrim(remark) <> ''),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX deal_stage_remarks_deal_idx ON public.deal_stage_remarks(deal_id, created_at);
CREATE INDEX deal_stage_remarks_stage_idx ON public.deal_stage_remarks(stage_id);
GRANT SELECT, INSERT ON public.deal_stage_remarks TO authenticated;
GRANT ALL ON public.deal_stage_remarks TO service_role;
ALTER TABLE public.deal_stage_remarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY deal_stage_remarks_select ON public.deal_stage_remarks FOR SELECT TO authenticated
  USING (deal_id IN (SELECT id FROM public.deals));
CREATE POLICY deal_stage_remarks_insert ON public.deal_stage_remarks FOR INSERT TO authenticated
  WITH CHECK (created_by = (select auth.uid()) AND deal_id IN (SELECT id FROM public.deals));