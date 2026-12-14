-- FD-60: Finn saker der Stortinget detail_json har refh- eksport_id men referat-lenke (refs-) i lenke_url.
-- Kjør read-only i prod før migrasjon 20261215000000 apply.
-- Valgfritt: sammenlign med feilinnhentet tekst (Epstein-høring) i stortinget_issue_documents.

-- 1) Kandidater fra cachet sak-JSON (alle saker med mismatch i publikasjon_referanse_liste)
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

-- 2) Allerede lagret feilkoblet innhold (Jeffrey Epstein i kildetekst på saker som ikke handler om Epstein)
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