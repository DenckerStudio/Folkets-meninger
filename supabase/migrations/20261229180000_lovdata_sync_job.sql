-- Lovdata bakgrunnssynk-status (singleton). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.lovdata_sync_job (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'running', 'done', 'failed')),
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb
);

ALTER TABLE public.lovdata_sync_job ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lovdata_sync_job FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.lovdata_sync_job TO service_role;
GRANT SELECT ON TABLE public.lovdata_sync_job TO authenticated;

DROP POLICY IF EXISTS lovdata_sync_job_admin_select ON public.lovdata_sync_job;
CREATE POLICY lovdata_sync_job_admin_select ON public.lovdata_sync_job
  FOR SELECT TO authenticated USING (public.is_admin());

INSERT INTO public.lovdata_sync_job (id, status) VALUES (1, 'idle')
ON CONFLICT (id) DO NOTHING;

COMMIT;

NOTIFY pgrst, 'reload schema';