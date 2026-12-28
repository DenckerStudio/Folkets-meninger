-- Publiseringsstudio: utkastkø-godkjenning før Postiz/Listmonk (additiv).
-- Nye statuser: til_godkjenning, godkjent.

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