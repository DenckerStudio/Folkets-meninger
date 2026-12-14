-- FD-60: Feil kildetekst når Stortinget JSON har eksport_id refh-… men lenke_url peker på refs-….
-- Sletter feilinnhentet dokument (Epstein-høringstekst m.m.) for sak 200376 og 200404 slik at cron/backfill
-- kan hente på nytt med riktig publikasjonid etter app-deploy.
-- Manuel apply: Coolify Expert (backup, dry-run, GO).

BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.document_chunks
WHERE issue_id IN ('200376', '200404')
  AND document_id LIKE 'refh-202526-09-30%';

DELETE FROM public.stortinget_issue_documents
WHERE issue_id IN ('200376', '200404')
  AND document_id LIKE 'refh-202526-09-30%';

-- Tving ny AI-kilde når dokumentene er re-ingestet (app + n8n).
UPDATE public.stortinget_issues
SET
  ai_summary_source_context = NULL,
  ai_summary_source_json = NULL,
  ai_summary_source_hash = NULL,
  ai_summary_source_updated_at = NULL
WHERE id IN ('200376', '200404');

COMMIT;