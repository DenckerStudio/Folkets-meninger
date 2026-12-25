-- fm-admin «Ord vs. handling»: utkastkø-status, avvisning og idempotent n8n-inntak.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.ord_vs_handling_drafts
  DROP CONSTRAINT IF EXISTS ord_vs_handling_drafts_workflow_status_check;

UPDATE public.ord_vs_handling_drafts
SET workflow_status = 'til_vurdering'
WHERE workflow_status = 'draft';

ALTER TABLE public.ord_vs_handling_drafts
  ADD CONSTRAINT ord_vs_handling_drafts_workflow_status_check CHECK (
    workflow_status IN ('til_vurdering', 'godkjent_cms', 'avvist')
  );

ALTER TABLE public.ord_vs_handling_drafts
  ALTER COLUMN workflow_status SET DEFAULT 'til_vurdering';

ALTER TABLE public.ord_vs_handling_drafts
  ADD COLUMN IF NOT EXISTS ingest_fingerprint text,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manuel';

ALTER TABLE public.ord_vs_handling_drafts
  DROP CONSTRAINT IF EXISTS ord_vs_handling_drafts_source_check;

ALTER TABLE public.ord_vs_handling_drafts
  ADD CONSTRAINT ord_vs_handling_drafts_source_check CHECK (
    source IN ('manuel', 'n8n')
  );

CREATE UNIQUE INDEX IF NOT EXISTS ord_vs_handling_drafts_ingest_fp_unique
  ON public.ord_vs_handling_drafts (ingest_fingerprint)
  WHERE ingest_fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS ord_vs_handling_drafts_status_updated_idx
  ON public.ord_vs_handling_drafts (workflow_status, updated_at DESC);

COMMIT;