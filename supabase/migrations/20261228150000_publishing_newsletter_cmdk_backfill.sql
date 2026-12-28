-- Cmd+K lagret HTML i intro_text; flytt til body_html uten å slette innhold.

BEGIN;

SET LOCAL lock_timeout = '4s';

UPDATE public.publishing_newsletter_drafts
SET
  body_html = intro_text,
  intro_text = COALESCE(NULLIF(trim(preheader), ''), ''),
  weekly_sources = CASE
    WHEN weekly_sources IS NULL OR weekly_sources = '{}'::jsonb THEN '{}'::jsonb
    ELSE weekly_sources
  END
WHERE (body_html IS NULL OR btrim(body_html) = '')
  AND btrim(intro_text) ~ '^<'
  AND items = '[]'::jsonb
  AND workflow_status IN ('draft', 'til_godkjenning', 'scheduled')
  AND listmonk_campaign_ref IS NULL;

COMMIT;