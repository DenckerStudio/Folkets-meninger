-- On-demand admin research dossiers (Sakssøk). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.research_sakssok_dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_statement text NOT NULL CHECK (char_length(btrim(problem_statement)) BETWEEN 3 AND 500),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  sub_searches jsonb NOT NULL DEFAULT '[]'::jsonb,
  dossier jsonb NOT NULL DEFAULT '{}'::jsonb,
  fact_receipt text,
  error text,
  blog_draft_slug text,
  poll_draft_id uuid REFERENCES public.polls (id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS research_sakssok_dossiers_created_at_idx
  ON public.research_sakssok_dossiers (created_at DESC);

CREATE INDEX IF NOT EXISTS research_sakssok_dossiers_status_idx
  ON public.research_sakssok_dossiers (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.research_sakssok_draft_receipts (
  dossier_id uuid PRIMARY KEY REFERENCES public.research_sakssok_dossiers (id) ON DELETE CASCADE,
  receipt text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lovdata_index_state (
  archive_name text PRIMARY KEY,
  last_modified timestamptz NOT NULL,
  document_count integer NOT NULL DEFAULT 0,
  synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.research_sakssok_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.research_sakssok_set_updated_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS research_sakssok_dossiers_updated_at ON public.research_sakssok_dossiers;
CREATE TRIGGER research_sakssok_dossiers_updated_at
  BEFORE UPDATE ON public.research_sakssok_dossiers
  FOR EACH ROW
  EXECUTE FUNCTION public.research_sakssok_set_updated_at();

DROP TRIGGER IF EXISTS research_sakssok_draft_receipts_updated_at ON public.research_sakssok_draft_receipts;
CREATE TRIGGER research_sakssok_draft_receipts_updated_at
  BEFORE UPDATE ON public.research_sakssok_draft_receipts
  FOR EACH ROW
  EXECUTE FUNCTION public.research_sakssok_set_updated_at();

ALTER TABLE public.research_sakssok_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_sakssok_draft_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lovdata_index_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.research_sakssok_dossiers FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.research_sakssok_draft_receipts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lovdata_index_state FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.research_sakssok_dossiers TO service_role;
GRANT ALL ON TABLE public.research_sakssok_draft_receipts TO service_role;
GRANT ALL ON TABLE public.lovdata_index_state TO service_role;

GRANT SELECT ON TABLE public.research_sakssok_dossiers TO authenticated;
GRANT SELECT ON TABLE public.research_sakssok_draft_receipts TO authenticated;
GRANT SELECT ON TABLE public.lovdata_index_state TO authenticated;

DROP POLICY IF EXISTS research_sakssok_dossiers_admin_select ON public.research_sakssok_dossiers;
CREATE POLICY research_sakssok_dossiers_admin_select ON public.research_sakssok_dossiers
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS research_sakssok_draft_receipts_admin_select ON public.research_sakssok_draft_receipts;
CREATE POLICY research_sakssok_draft_receipts_admin_select ON public.research_sakssok_draft_receipts
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS lovdata_index_state_admin_select ON public.lovdata_index_state;
CREATE POLICY lovdata_index_state_admin_select ON public.lovdata_index_state
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

COMMIT;

NOTIFY pgrst, 'reload schema';