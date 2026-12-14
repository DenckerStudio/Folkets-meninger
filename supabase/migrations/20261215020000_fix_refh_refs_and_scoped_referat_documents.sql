-- FD-66: Oppfølging feil kildetekst på saker.
--
-- A) Superset av 20261215000000: slett lagrede refh-…-dokumenter/chunks der cachet sak-JSON har
--    eksport_id refh-… men lenke_url peker på refs-… (samme kriterium som
--    supabase/queries/find_refh_refs_export_id_mismatch.sql §1). Idempotent — 200376/200404 kan
--    allerede være ryddet etter 20261215000000.
--
-- B) Slett kun feilinnhentet refs-underdokument der hele møtereferatet ble lagret: scoped
--    document_id (referatsaker / voteringer / agenda-tall-suffiks) OG kildetekst inneholder
--    «Jeffrey Epstein» mens sakstittel ikke handler om Epstein/gransking. Korrekte dokumenter
--    på samme sak berøres ikke.
--
-- Etter merge + deploy: cron/backfill henter på nytt med avklippet tekst (se PR).
-- Manuel apply: Coolify Expert (backup, dry-run, GO).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TEMP TABLE _fd66_affected_issues (issue_id text PRIMARY KEY) ON COMMIT DROP;

INSERT INTO _fd66_affected_issues (issue_id)
SELECT DISTINCT d.issue_id
FROM public.stortinget_issue_documents AS d
JOIN public.stortinget_issues AS i ON i.id = d.issue_id
CROSS JOIN LATERAL jsonb_array_elements(
  COALESCE(i.detail_json -> 'publikasjon_referanse_liste', '[]'::jsonb)
) AS ref
WHERE d.document_id ~* '^refh-'
  AND (ref ->> 'eksport_id') ~* '^refh-'
  AND (ref ->> 'lenke_url') ~* '/refs-[a-z0-9-]+'
  AND d.document_id LIKE (ref ->> 'eksport_id') || '%'
ON CONFLICT (issue_id) DO NOTHING;

INSERT INTO _fd66_affected_issues (issue_id)
SELECT DISTINCT d.issue_id
FROM public.stortinget_issue_documents AS d
JOIN public.stortinget_issues AS i ON i.id = d.issue_id
WHERE d.document_id ~* '^refs-'
  AND (
    d.document_id LIKE '%--referatsaker%'
    OR d.document_id LIKE '%--voteringer%'
    OR d.document_id ~ '^refs-[0-9]{6}-[0-9]{2}-[0-9]{2}--[0-9]+$'
  )
  AND COALESCE(d.content_full_text, '') ILIKE '%Jeffrey Epstein%'
  AND COALESCE(i.title, '') NOT ILIKE '%Epstein%'
  AND COALESCE(i.title, '') NOT ILIKE '%gransking%kommisjon%'
ON CONFLICT (issue_id) DO NOTHING;

DELETE FROM public.document_chunks AS c
USING public.stortinget_issue_documents AS d
JOIN public.stortinget_issues AS i ON i.id = d.issue_id
WHERE c.issue_id = d.issue_id
  AND c.document_id = d.document_id
  AND (
    (
      d.document_id ~* '^refh-'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(i.detail_json -> 'publikasjon_referanse_liste', '[]'::jsonb)) AS ref
        WHERE (ref ->> 'eksport_id') ~* '^refh-'
          AND (ref ->> 'lenke_url') ~* '/refs-[a-z0-9-]+'
          AND d.document_id LIKE (ref ->> 'eksport_id') || '%'
      )
    )
    OR (
      d.document_id ~* '^refs-'
      AND (
        d.document_id LIKE '%--referatsaker%'
        OR d.document_id LIKE '%--voteringer%'
        OR d.document_id ~ '^refs-[0-9]{6}-[0-9]{2}-[0-9]{2}--[0-9]+$'
      )
      AND COALESCE(d.content_full_text, '') ILIKE '%Jeffrey Epstein%'
      AND COALESCE(i.title, '') NOT ILIKE '%Epstein%'
      AND COALESCE(i.title, '') NOT ILIKE '%gransking%kommisjon%'
    )
  );

DELETE FROM public.stortinget_issue_documents AS d
USING public.stortinget_issues AS i
WHERE d.issue_id = i.id
  AND (
    (
      d.document_id ~* '^refh-'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(i.detail_json -> 'publikasjon_referanse_liste', '[]'::jsonb)) AS ref
        WHERE (ref ->> 'eksport_id') ~* '^refh-'
          AND (ref ->> 'lenke_url') ~* '/refs-[a-z0-9-]+'
          AND d.document_id LIKE (ref ->> 'eksport_id') || '%'
      )
    )
    OR (
      d.document_id ~* '^refs-'
      AND (
        d.document_id LIKE '%--referatsaker%'
        OR d.document_id LIKE '%--voteringer%'
        OR d.document_id ~ '^refs-[0-9]{6}-[0-9]{2}-[0-9]{2}--[0-9]+$'
      )
      AND COALESCE(d.content_full_text, '') ILIKE '%Jeffrey Epstein%'
      AND COALESCE(i.title, '') NOT ILIKE '%Epstein%'
      AND COALESCE(i.title, '') NOT ILIKE '%gransking%kommisjon%'
    )
  );

UPDATE public.stortinget_issues AS i
SET
  ai_summary_source_context = NULL,
  ai_summary_source_json = NULL,
  ai_summary_source_hash = NULL,
  ai_summary_source_updated_at = NULL
FROM _fd66_affected_issues AS a
WHERE i.id = a.issue_id;

COMMIT;