-- n8n ukentlig nyhetsbrev: idempotent ingest-nøkkel + faktakvittering + visningsnavn

BEGIN;

SET LOCAL lock_timeout = '4s';

ALTER TABLE public.publishing_newsletter_drafts
  ADD COLUMN IF NOT EXISTS draft_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS generation_fingerprint text,
  ADD COLUMN IF NOT EXISTS internal_fact_receipt jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS publishing_newsletter_drafts_week_fingerprint_uidx
  ON public.publishing_newsletter_drafts (generation_fingerprint)
  WHERE generation_fingerprint IS NOT NULL AND workflow_status <> 'avvist';

COMMIT;