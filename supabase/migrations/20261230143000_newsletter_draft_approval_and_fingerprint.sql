-- Nyhetsbrev: godkjenning-metadata og én rad per generation_fingerprint (inkl. avvist).

BEGIN;

SET LOCAL lock_timeout = '4s';

ALTER TABLE public.publishing_newsletter_drafts
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

DROP INDEX IF EXISTS public.publishing_newsletter_drafts_week_fingerprint_uidx;

CREATE UNIQUE INDEX IF NOT EXISTS publishing_newsletter_drafts_week_fingerprint_uidx
  ON public.publishing_newsletter_drafts (generation_fingerprint)
  WHERE generation_fingerprint IS NOT NULL;

COMMIT;