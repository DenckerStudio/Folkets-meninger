-- fm-admin «Ord vs. handling»: redaksjonelle utkast og intern faktakvittering — aldri auto-publisering.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.ord_vs_handling_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_status text NOT NULL DEFAULT 'draft',
  working_title text NOT NULL DEFAULT '',
  form_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  internal_fact_receipt jsonb NOT NULL DEFAULT '{}'::jsonb,
  cms_post_id text,
  cms_slug text,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ord_vs_handling_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft')
  )
);

CREATE INDEX IF NOT EXISTS ord_vs_handling_drafts_updated_idx
  ON public.ord_vs_handling_drafts (updated_at DESC);

ALTER TABLE public.ord_vs_handling_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ord_vs_handling_drafts_admin_select ON public.ord_vs_handling_drafts;
CREATE POLICY ord_vs_handling_drafts_admin_select ON public.ord_vs_handling_drafts
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.ord_vs_handling_drafts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ord_vs_handling_drafts TO service_role;
GRANT SELECT ON TABLE public.ord_vs_handling_drafts TO authenticated;

DROP TRIGGER IF EXISTS ord_vs_handling_drafts_updated_at ON public.ord_vs_handling_drafts;
CREATE TRIGGER ord_vs_handling_drafts_updated_at
  BEFORE UPDATE ON public.ord_vs_handling_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

COMMIT;