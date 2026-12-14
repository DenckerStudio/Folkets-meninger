-- FD-60 / FD-66: Finn feil kildetekst på saker (read-only i prod).
-- Kjør før og etter migrasjon 20261215020000 apply (og ved behov 20261215000000).

-- 1) Kandidater fra cachet sak-JSON: refh- eksport_id men referat-lenke (refs-) i lenke_url
SELECT
  i.id AS issue_id,
  i.title AS issue_title,
  ref ->> 'eksport_id' AS api_eksport_id,
  ref ->> 'lenke_tekst' AS lenke_tekst,
  ref ->> 'lenke_url' AS lenke_url
FROM public.stortinget_issues AS i
CROSS JOIN LATERAL jsonb_array_elements(
  COALESCE(i.detail_json -> 'publikasjon_referanse_liste', '[]'::jsonb)
) AS ref
WHERE (ref ->> 'eksport_id') ~* '^refh-'
  AND (ref ->> 'lenke_url') ~* '/refs-[a-z0-9-]+'
ORDER BY i.id;

-- 2) Lagrede refh-dokumenter på saker med mismatch (etter A-opprydding skal være tom)
SELECT
  d.issue_id,
  i.title,
  d.document_id,
  d.title AS document_title,
  d.ingest_status,
  left(d.content_full_text, 120) AS content_preview
FROM public.stortinget_issue_documents AS d
JOIN public.stortinget_issues AS i ON i.id = d.issue_id
WHERE d.document_id ~* '^refh-'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(COALESCE(i.detail_json -> 'publikasjon_referanse_liste', '[]'::jsonb)) AS ref
    WHERE (ref ->> 'eksport_id') ~* '^refh-'
      AND (ref ->> 'lenke_url') ~* '/refs-[a-z0-9-]+'
      AND d.document_id LIKE (ref ->> 'eksport_id') || '%'
  )
ORDER BY d.issue_id, d.document_id;

-- 3) B-tilfelle: scoped refs-dokument (hele møtet ingested) med kryssforurensning (Epstein-tekst)
SELECT
  d.issue_id,
  i.title,
  d.document_id,
  d.title AS document_title,
  left(d.content_full_text, 120) AS content_preview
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
ORDER BY d.issue_id, d.document_id;

-- 4) Bredere sporings-query (valgfri): Epstein i kildetekst der sakstittel ikke matcher
SELECT
  d.issue_id,
  i.title,
  d.document_id,
  d.title AS document_title,
  left(d.content_full_text, 120) AS content_preview
FROM public.stortinget_issue_documents AS d
JOIN public.stortinget_issues AS i ON i.id = d.issue_id
WHERE d.content_full_text ILIKE '%Jeffrey Epstein%'
  AND i.title NOT ILIKE '%Epstein%'
  AND i.title NOT ILIKE '%gransking%kommisjon%'
ORDER BY d.issue_id, d.document_id;