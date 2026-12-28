-- Ukentlig nyhetsbrev: lagre full HTML og kilder for godkjenning/Listmonk.

BEGIN;

SET LOCAL lock_timeout = '4s';

ALTER TABLE public.publishing_newsletter_drafts
  ADD COLUMN IF NOT EXISTS body_html text NOT NULL DEFAULT '';

ALTER TABLE public.publishing_newsletter_drafts
  ADD COLUMN IF NOT EXISTS weekly_sources jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMIT;