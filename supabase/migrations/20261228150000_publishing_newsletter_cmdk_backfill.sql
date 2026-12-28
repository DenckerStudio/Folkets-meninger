-- Cmd+K lagret generert ukentlig HTML i intro_text; flytt til body_html uten å slette innhold.

BEGIN;

SET LOCAL lock_timeout = '4s';

UPDATE public.publishing_newsletter_drafts
SET
  body_html = intro_text,
  intro_text = COALESCE(NULLIF(trim(preheader), ''), '')
WHERE (body_html IS NULL OR btrim(body_html) = '')
  AND btrim(intro_text) ~* '^<!DOCTYPE html'
  AND intro_text LIKE '%Ukens Folkets Meninger%'
  AND intro_text LIKE '%1. Ukens viktigste sak%'
  AND intro_text LIKE '%2. Hva folk lurte på%'
  AND items = '[]'::jsonb
  AND workflow_status IN ('draft', 'til_godkjenning', 'scheduled')
  AND listmonk_campaign_ref IS NULL;

COMMIT;