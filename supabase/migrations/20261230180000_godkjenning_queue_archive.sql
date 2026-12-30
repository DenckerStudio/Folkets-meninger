-- fm-admin utkastkø: arkiv, auto-arkiv-innstilling og utvidet workflow_status.
-- Manuell apply på prod (Chief of Staff).
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.admin_hub_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.admin_hub_settings IS
  'Admin-hub nøkkel/verdi-innstillinger (service_role skriver; admin-API leser).';

INSERT INTO public.admin_hub_settings (key, value)
VALUES ('godkjenning_queue_auto_archive_days', '7'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.godkjenning_queue_archive (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_key text NOT NULL,
  content_type text NOT NULL,
  content_id text NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  archived_reason text NOT NULL,
  title_snapshot text NULL,
  auto_archived boolean NOT NULL DEFAULT false,
  restored_at timestamptz NULL
);

COMMENT ON TABLE public.godkjenning_queue_archive IS
  'Myk arkivering fra utkastkø (gjenopprettbar med restored_at).';

CREATE UNIQUE INDEX IF NOT EXISTS godkjenning_queue_archive_active_item_key_idx
  ON public.godkjenning_queue_archive (item_key)
  WHERE restored_at IS NULL;

CREATE INDEX IF NOT EXISTS godkjenning_queue_archive_archived_at_idx
  ON public.godkjenning_queue_archive (archived_at DESC);

ALTER TABLE public.admin_hub_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.godkjenning_queue_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_hub_settings_admin_select ON public.admin_hub_settings;
CREATE POLICY admin_hub_settings_admin_select ON public.admin_hub_settings
  FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS godkjenning_queue_archive_admin_select ON public.godkjenning_queue_archive;
CREATE POLICY godkjenning_queue_archive_admin_select ON public.godkjenning_queue_archive
  FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

REVOKE ALL ON TABLE public.admin_hub_settings FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.godkjenning_queue_archive FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.admin_hub_settings TO authenticated;
GRANT SELECT ON TABLE public.godkjenning_queue_archive TO authenticated;
GRANT ALL ON TABLE public.admin_hub_settings TO service_role;
GRANT ALL ON TABLE public.godkjenning_queue_archive TO service_role;

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_workflow_status_check;
ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled', 'avvist', 'til_godkjenning', 'godkjent', 'arkivert')
  );

ALTER TABLE public.publishing_newsletter_drafts
  DROP CONSTRAINT IF EXISTS publishing_newsletter_drafts_workflow_status_check;
ALTER TABLE public.publishing_newsletter_drafts
  ADD CONSTRAINT publishing_newsletter_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled', 'avvist', 'til_godkjenning', 'godkjent', 'arkivert')
  );

ALTER TABLE public.publishing_some_drafts
  ADD COLUMN IF NOT EXISTS queue_archived_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS queue_archived_reason text NULL;

ALTER TABLE public.publishing_newsletter_drafts
  ADD COLUMN IF NOT EXISTS queue_archived_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS queue_archived_reason text NULL;

COMMENT ON COLUMN public.publishing_some_drafts.queue_archived_at IS
  'Arkivert fra utkastkø (mykt; ikke slettet).';
COMMENT ON COLUMN public.publishing_newsletter_drafts.queue_archived_at IS
  'Arkivert fra utkastkø (mykt; ikke slettet).';

COMMIT;