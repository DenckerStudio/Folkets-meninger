-- Publiseringsstudio: utkastkø-godkjenning før Postiz/Listmonk (additiv).
-- Nye statuser: til_godkjenning, godkjent.

BEGIN;

SET LOCAL lock_timeout = '4s';

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_workflow_status_check;

ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled', 'avvist', 'til_godkjenning', 'godkjent')
  );

ALTER TABLE public.publishing_newsletter_drafts
  DROP CONSTRAINT IF EXISTS publishing_newsletter_drafts_workflow_status_check;

ALTER TABLE public.publishing_newsletter_drafts
  ADD CONSTRAINT publishing_newsletter_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled', 'avvist', 'til_godkjenning', 'godkjent')
  );

-- Eksisterende auto-genererte SoMe-utkast som fortsatt er «draft» skal vises i køen.
UPDATE public.publishing_some_drafts
SET workflow_status = 'til_godkjenning'
WHERE workflow_status = 'draft'
  AND postiz_draft_ref IS NULL
  AND (
    NULLIF(TRIM(auto_source_kind), '') IS NOT NULL
    OR NULLIF(TRIM(generation_fingerprint), '') IS NOT NULL
  );

COMMIT;