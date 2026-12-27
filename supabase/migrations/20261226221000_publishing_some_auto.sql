-- fm-admin Publiseringsstudio: automatisk SoMe-motor (kun utkast) + avvisning.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.publishing_some_drafts
  ADD COLUMN IF NOT EXISTS generation_fingerprint text,
  ADD COLUMN IF NOT EXISTS auto_source_kind text,
  ADD COLUMN IF NOT EXISTS internal_fact_receipt jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_workflow_status_check;
ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_workflow_status_check CHECK (
    workflow_status IN ('draft', 'scheduled', 'avvist')
  );

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_related_kind_check;
ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_related_kind_check CHECK (
    related_kind IS NULL OR related_kind IN ('blog', 'sak', 'ord_vs_handling', 'debatten', 'search')
  );

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_auto_source_kind_check;
ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_auto_source_kind_check CHECK (
    auto_source_kind IS NULL OR auto_source_kind IN ('blog', 'traffic', 'search', 'ord_vs_handling', 'debatten')
  );

CREATE UNIQUE INDEX IF NOT EXISTS publishing_some_drafts_generation_dedup_idx
  ON public.publishing_some_drafts (channel, generation_fingerprint)
  WHERE generation_fingerprint IS NOT NULL AND workflow_status <> 'avvist';

COMMIT;