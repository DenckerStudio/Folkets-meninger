-- Publiseringsstudio: kvalitetssperrer, tråder, publiseringsjobber og prøveutvalg.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.publishing_some_drafts
  ADD COLUMN IF NOT EXISTS case_key text,
  ADD COLUMN IF NOT EXISTS thread_parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS quality_gate jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS publishing_some_drafts_case_key_idx
  ON public.publishing_some_drafts (case_key)
  WHERE case_key IS NOT NULL;

-- Manuell/planlagt publisering fra fm-admin (idempotent via idempotency_key).
CREATE TABLE IF NOT EXISTS public.publishing_some_publish_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_key text NOT NULL,
  idempotency_key text NOT NULL,
  channels jsonb NOT NULL DEFAULT '[]'::jsonb,
  scheduled_at timestamptz,
  workflow_status text NOT NULL DEFAULT 'pending',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publishing_some_publish_jobs_status_check CHECK (
    workflow_status IN ('pending', 'scheduled', 'publishing', 'published', 'partial', 'failed', 'cancelled')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS publishing_some_publish_jobs_idempotency_idx
  ON public.publishing_some_publish_jobs (idempotency_key);

CREATE INDEX IF NOT EXISTS publishing_some_publish_jobs_scheduled_idx
  ON public.publishing_some_publish_jobs (workflow_status, scheduled_at DESC NULLS LAST);

ALTER TABLE public.publishing_some_publish_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS publishing_some_publish_jobs_admin_select ON public.publishing_some_publish_jobs;
CREATE POLICY publishing_some_publish_jobs_admin_select ON public.publishing_some_publish_jobs
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.publishing_some_publish_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.publishing_some_publish_jobs TO service_role;
GRANT SELECT ON TABLE public.publishing_some_publish_jobs TO authenticated;

DROP TRIGGER IF EXISTS publishing_some_publish_jobs_updated_at ON public.publishing_some_publish_jobs;
CREATE TRIGGER publishing_some_publish_jobs_updated_at
  BEFORE UPDATE ON public.publishing_some_publish_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Daglig prøveutvalg (kun visning i fm-admin — ingen autopublisering).
CREATE TABLE IF NOT EXISTS public.publishing_some_trial_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pick_date date NOT NULL,
  case_key text,
  draft_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  channels text[] NOT NULL DEFAULT '{}'::text[],
  reason text NOT NULL DEFAULT '',
  score jsonb NOT NULL DEFAULT '{}'::jsonb,
  log jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publishing_some_trial_picks_pick_date_unique UNIQUE (pick_date)
);

ALTER TABLE public.publishing_some_trial_picks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS publishing_some_trial_picks_admin_select ON public.publishing_some_trial_picks;
CREATE POLICY publishing_some_trial_picks_admin_select ON public.publishing_some_trial_picks
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.publishing_some_trial_picks FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.publishing_some_trial_picks TO service_role;
GRANT SELECT ON TABLE public.publishing_some_trial_picks TO authenticated;

COMMIT;