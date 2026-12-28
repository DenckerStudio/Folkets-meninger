-- Ukentlig/genererte nyhetsbrev-utkast i «draft» skal vises i utkastkø (body_html eller weekly_sources).

BEGIN;

SET LOCAL lock_timeout = '4s';

UPDATE public.publishing_newsletter_drafts
SET workflow_status = 'til_godkjenning'
WHERE workflow_status = 'draft'
  AND listmonk_campaign_ref IS NULL
  AND (
    NULLIF(TRIM(body_html), '') IS NOT NULL
    OR (weekly_sources IS NOT NULL AND weekly_sources <> '{}'::jsonb)
  );

COMMIT;