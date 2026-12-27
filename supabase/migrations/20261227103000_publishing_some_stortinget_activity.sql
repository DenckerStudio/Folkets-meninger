-- SoMe-motor: ny kilde stortinget_activity (nylige saker/voteringer).
-- Manuell apply på prod (Coolify Expert).

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.publishing_some_drafts
  DROP CONSTRAINT IF EXISTS publishing_some_drafts_auto_source_kind_check;
ALTER TABLE public.publishing_some_drafts
  ADD CONSTRAINT publishing_some_drafts_auto_source_kind_check CHECK (
    auto_source_kind IS NULL OR auto_source_kind IN (
      'blog',
      'traffic',
      'search',
      'ord_vs_handling',
      'debatten',
      'stortinget_activity'
    )
  );

COMMIT;