-- Hybrid search: slim id/score branches + single PK enrich at end (stored dc.tsv for FTS).
-- SET LOCAL work_mem=32MB: prod dry-run had ~130MB temp spill on FTS/sort (transaction-scoped only).
-- Apply after 20261207190100 (CREATE OR REPLACE on top of 20261207190000).
BEGIN;

DROP FUNCTION IF EXISTS public.search_chunks_hybrid(
  text,
  vector,
  text[],
  text[],
  text,
  text,
  boolean,
  timestamptz,
  text,
  int
);

CREATE OR REPLACE FUNCTION public.search_chunks_hybrid(
  query_text text,
  query_embedding vector(1024) DEFAULT NULL,
  filter_issue_ids text[] DEFAULT NULL,
  filter_document_kinds text[] DEFAULT NULL,
  filter_sesjon text DEFAULT NULL,
  filter_komite text DEFAULT NULL,
  filter_ferdigbehandlet boolean DEFAULT NULL,
  filter_published_after timestamptz DEFAULT NULL,
  filter_hearing_id text DEFAULT NULL,
  match_count int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  issue_id text,
  hearing_id text,
  hearing_document_id uuid,
  document_id text,
  document_title text,
  document_kind text,
  source_url text,
  chunk_index int,
  content text,
  score_lexical real,
  score_semantic real,
  score_fused real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
  WITH _hnsw AS (
    SELECT
      set_config('hnsw.ef_search', '64', true),
      set_config('hnsw.iterative_scan', 'relaxed_order', true),
      set_config('pg_trgm.word_similarity_threshold', '0.6', true),
      set_config('work_mem', '32MB', true)
  ),
  params AS (
    SELECT
      nullif(btrim(coalesce(query_text, '')), '') AS qtext,
      CASE
        WHEN nullif(btrim(coalesce(query_text, '')), '') IS NULL THEN NULL::tsquery
        ELSE websearch_to_tsquery('norwegian', nullif(btrim(coalesce(query_text, '')), ''))
      END AS tsq,
      CASE
        WHEN nullif(btrim(coalesce(query_text, '')), '') IS NULL THEN NULL::tsquery
        ELSE (
          SELECT CASE WHEN lt IS NULL OR char_length(lt) < 2 THEN NULL::tsquery
            ELSE to_tsquery('norwegian', lt || ':*') END
          FROM (SELECT (regexp_match(nullif(btrim(coalesce(query_text, '')), ''), '([[:alnum:]]+)$'))[1] AS lt) x
        )
      END AS tsq_prefix,
      nullif(btrim(coalesce(query_text, '')), '') AS qtext_full,
      GREATEST(coalesce(match_count, 8), 1) AS k,
      LEAST(GREATEST(coalesce(match_count, 8), 1) * 2, 48) AS branch_limit,
      LEAST(GREATEST(coalesce(match_count, 8), 1) * 3, 72) AS fts_prefetch_limit,
      (query_embedding IS NULL) AS lexical_only_mode,
      (
        query_embedding IS NULL
        AND char_length(nullif(btrim(coalesce(query_text, '')), '')) <= 20
      ) AS allow_title_trgm,
      query_embedding AS qemb,
      filter_issue_ids AS issue_ids,
      filter_document_kinds AS doc_kinds,
      nullif(btrim(coalesce(filter_sesjon, '')), '') AS sesjon,
      nullif(btrim(coalesce(filter_komite, '')), '') AS komite,
      filter_ferdigbehandlet AS ferdig,
      filter_published_after AS published_after,
      nullif(btrim(coalesce(filter_hearing_id, '')), '') AS hearing_id,
      (
        nullif(btrim(coalesce(filter_sesjon, '')), '') IS NOT NULL
        OR nullif(btrim(coalesce(filter_komite, '')), '') IS NOT NULL
        OR filter_ferdigbehandlet IS NOT NULL
        OR filter_published_after IS NOT NULL
        OR filter_document_kinds IS NOT NULL
      ) AS has_issue_meta_filters
    FROM _hnsw
  ),
  issue_sem_ann_open AS MATERIALIZED (
    SELECT
      dc.id,
      dc.chunk_index,
      dc.issue_id,
      dc.document_id,
      (dc.embedding_v2 <=> query_embedding) AS dist
    FROM public.document_chunks dc
    WHERE query_embedding IS NOT NULL
      AND filter_issue_ids IS NULL
      AND nullif(btrim(coalesce(filter_hearing_id, '')), '') IS NULL
      AND dc.hearing_document_id IS NULL
      AND dc.embedding_v2 IS NOT NULL
      AND dc.embedding_v2_status = 'ready'
    ORDER BY dc.embedding_v2 <=> query_embedding
    LIMIT (
      CASE
        WHEN nullif(btrim(coalesce(filter_sesjon, '')), '') IS NOT NULL
          OR nullif(btrim(coalesce(filter_komite, '')), '') IS NOT NULL
          OR filter_ferdigbehandlet IS NOT NULL
          OR filter_published_after IS NOT NULL
          OR filter_document_kinds IS NOT NULL
        THEN 200
        ELSE 64
      END
    )
  ),
  issue_sem_open AS MATERIALIZED (
    SELECT
      ann.id,
      ann.chunk_index,
      (1 - ann.dist)::real AS score_semantic
    FROM issue_sem_ann_open ann
    INNER JOIN public.document_chunks dc ON dc.id = ann.id
    INNER JOIN public.stortinget_issues i ON i.id = ann.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = ann.issue_id AND d.document_id = ann.document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NULL
      AND p.issue_ids IS NULL
      AND query_embedding IS NOT NULL
      AND (
        p.doc_kinds IS NULL
        OR coalesce(d.document_type, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
      AND (p.sesjon IS NULL OR coalesce(
        nullif(trim(i.detail_json->>'sak_sesjon'), ''),
        nullif(trim(i.detail_json->>'sesjon_id'), '')
      ) = p.sesjon)
      AND (p.komite IS NULL OR nullif(trim(i.detail_json->'komite'->>'navn'), '') = p.komite)
      AND (p.ferdig IS NULL OR i.ferdigbehandlet IS NOT DISTINCT FROM p.ferdig)
      AND (p.published_after IS NULL OR i.first_seen_at >= p.published_after)
    ORDER BY ann.dist ASC, ann.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_sem_scoped AS MATERIALIZED (
    SELECT
      dc.id,
      dc.chunk_index,
      (1 - (dc.embedding_v2 <=> query_embedding))::real AS score_semantic
    FROM public.document_chunks dc
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
    CROSS JOIN params p
    WHERE query_embedding IS NOT NULL
      AND p.hearing_id IS NULL
      AND p.issue_ids IS NOT NULL
      AND dc.issue_id = ANY (p.issue_ids)
      AND dc.hearing_document_id IS NULL
      AND dc.embedding_v2 IS NOT NULL
      AND dc.embedding_v2_status = 'ready'
      AND (
        p.doc_kinds IS NULL
        OR coalesce(d.document_type, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
      AND (p.sesjon IS NULL OR coalesce(
        nullif(trim(i.detail_json->>'sak_sesjon'), ''),
        nullif(trim(i.detail_json->>'sesjon_id'), '')
      ) = p.sesjon)
      AND (p.komite IS NULL OR nullif(trim(i.detail_json->'komite'->>'navn'), '') = p.komite)
      AND (p.ferdig IS NULL OR i.ferdigbehandlet IS NOT DISTINCT FROM p.ferdig)
      AND (p.published_after IS NULL OR i.first_seen_at >= p.published_after)
    ORDER BY dc.embedding_v2 <=> query_embedding ASC, dc.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_sem AS (
    SELECT
      s.id,
      s.chunk_index,
      s.score_semantic,
      row_number() OVER (ORDER BY s.score_semantic DESC NULLS LAST, s.chunk_index ASC)::int AS sem_rank
    FROM issue_sem_open s
    UNION ALL
    SELECT
      s.id,
      s.chunk_index,
      s.score_semantic,
      row_number() OVER (ORDER BY s.score_semantic DESC NULLS LAST, s.chunk_index ASC)::int AS sem_rank
    FROM issue_sem_scoped s
  ),
  issue_lex_fts_ranked AS MATERIALIZED (
    SELECT
      dc.id,
      dc.chunk_index,
      greatest(
        coalesce(ts_rank_cd(dc.tsv, p.tsq), 0),
        coalesce(ts_rank_cd(dc.tsv, p.tsq_prefix), 0)
      )::real AS score_lexical
    FROM public.document_chunks dc
    CROSS JOIN params p
    WHERE p.hearing_id IS NULL
      AND p.qtext_full IS NOT NULL
      AND dc.hearing_document_id IS NULL
      AND (
        (p.tsq IS NOT NULL AND dc.tsv @@ p.tsq)
        OR (p.tsq_prefix IS NOT NULL AND dc.tsv @@ p.tsq_prefix)
      )
      AND (p.issue_ids IS NULL OR dc.issue_id = ANY (p.issue_ids))
    ORDER BY score_lexical DESC, dc.chunk_index ASC
    LIMIT (SELECT fts_prefetch_limit FROM params)
  ),
  issue_lex_fts_ranked_n AS (
    SELECT count(*)::int AS n FROM issue_lex_fts_ranked
  ),
  issue_lex_fts_filtered AS MATERIALIZED (
    SELECT
      r.id,
      r.chunk_index,
      r.score_lexical
    FROM issue_lex_fts_ranked r
    INNER JOIN public.document_chunks dc ON dc.id = r.id
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NULL
      AND (
        p.doc_kinds IS NULL
        OR coalesce(d.document_type, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
      AND (p.sesjon IS NULL OR coalesce(
        nullif(trim(i.detail_json->>'sak_sesjon'), ''),
        nullif(trim(i.detail_json->>'sesjon_id'), '')
      ) = p.sesjon)
      AND (p.komite IS NULL OR nullif(trim(i.detail_json->'komite'->>'navn'), '') = p.komite)
      AND (p.ferdig IS NULL OR i.ferdigbehandlet IS NOT DISTINCT FROM p.ferdig)
      AND (p.published_after IS NULL OR i.first_seen_at >= p.published_after)
    ORDER BY r.score_lexical DESC, r.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_lex_fts AS (
    SELECT
      f.id,
      f.chunk_index,
      f.score_lexical,
      row_number() OVER (ORDER BY f.score_lexical DESC, f.chunk_index ASC)::int AS lex_rank
    FROM issue_lex_fts_filtered f
  ),
  issue_lex_trgm_ranked AS (
    SELECT
      dc.id,
      dc.chunk_index,
      extensions.word_similarity(
        p.qtext_full,
        coalesce(nullif(trim(dc.metadata->>'document_title'), ''), '')
      )::real AS score_lexical
    FROM public.document_chunks dc
    CROSS JOIN params p
    CROSS JOIN issue_lex_fts_ranked_n rn
    WHERE p.hearing_id IS NULL
      AND p.lexical_only_mode
      AND p.allow_title_trgm
      AND dc.hearing_document_id IS NULL
      AND nullif(trim(coalesce(dc.metadata->>'document_title', '')), '') IS NOT NULL
      AND p.qtext_full <% coalesce(dc.metadata->>'document_title', '')
      AND (p.issue_ids IS NULL OR dc.issue_id = ANY (p.issue_ids))
      AND rn.n < (SELECT branch_limit FROM params)
      AND NOT EXISTS (SELECT 1 FROM issue_lex_fts_ranked f WHERE f.id = dc.id)
    ORDER BY score_lexical DESC, dc.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_lex_trgm_filtered AS MATERIALIZED (
    SELECT
      r.id,
      r.chunk_index,
      r.score_lexical
    FROM issue_lex_trgm_ranked r
    INNER JOIN public.document_chunks dc ON dc.id = r.id
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NULL
      AND (
        p.doc_kinds IS NULL
        OR coalesce(d.document_type, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
      AND (p.sesjon IS NULL OR coalesce(
        nullif(trim(i.detail_json->>'sak_sesjon'), ''),
        nullif(trim(i.detail_json->>'sesjon_id'), '')
      ) = p.sesjon)
      AND (p.komite IS NULL OR nullif(trim(i.detail_json->'komite'->>'navn'), '') = p.komite)
      AND (p.ferdig IS NULL OR i.ferdigbehandlet IS NOT DISTINCT FROM p.ferdig)
      AND (p.published_after IS NULL OR i.first_seen_at >= p.published_after)
    ORDER BY r.score_lexical DESC, r.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_lex_trgm AS (
    SELECT
      f.id,
      f.chunk_index,
      f.score_lexical,
      row_number() OVER (ORDER BY f.score_lexical DESC, f.chunk_index ASC)::int AS lex_rank
    FROM issue_lex_trgm_filtered f
  ),
  issue_lex AS MATERIALIZED (
    SELECT
      u.id,
      u.chunk_index,
      u.score_lexical,
      u.lex_rank
    FROM (
      SELECT * FROM issue_lex_fts
      UNION ALL
      SELECT * FROM issue_lex_trgm
    ) u
    ORDER BY u.score_lexical DESC, u.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_sem_ann AS MATERIALIZED (
    SELECT
      dc.id,
      dc.chunk_index,
      (dc.embedding_v2 <=> query_embedding) AS dist
    FROM public.document_chunks dc
    WHERE query_embedding IS NOT NULL
      AND nullif(btrim(coalesce(filter_hearing_id, '')), '') IS NOT NULL
      AND dc.hearing_id = nullif(btrim(coalesce(filter_hearing_id, '')), '')
      AND dc.embedding_v2 IS NOT NULL
      AND dc.embedding_v2_status = 'ready'
    ORDER BY dc.embedding_v2 <=> query_embedding
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_sem AS MATERIALIZED (
    SELECT
      a.id,
      a.chunk_index,
      (1 - a.dist)::real AS score_semantic,
      row_number() OVER (ORDER BY a.dist ASC, a.chunk_index ASC)::int AS sem_rank
    FROM hearing_sem_ann a
    INNER JOIN public.document_chunks dc ON dc.id = a.id
    INNER JOIN public.hearing_documents hd ON hd.id = dc.hearing_document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NOT NULL
      AND (
        p.doc_kinds IS NULL
        OR coalesce(hd.kind, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
    ORDER BY a.dist ASC, a.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_lex_ranked AS MATERIALIZED (
    SELECT
      dc.id,
      dc.chunk_index,
      greatest(
        coalesce(ts_rank_cd(dc.tsv, p.tsq), 0),
        coalesce(ts_rank_cd(dc.tsv, p.tsq_prefix), 0)
      )::real AS score_lexical
    FROM public.document_chunks dc
    JOIN public.hearing_documents hd ON hd.id = dc.hearing_document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NOT NULL
      AND dc.hearing_id = p.hearing_id
      AND p.qtext_full IS NOT NULL
      AND (
        (p.tsq IS NOT NULL AND dc.tsv @@ p.tsq)
        OR (p.tsq_prefix IS NOT NULL AND dc.tsv @@ p.tsq_prefix)
      )
      AND (
        p.doc_kinds IS NULL
        OR coalesce(hd.kind, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
    ORDER BY score_lexical DESC, dc.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_lex AS (
    SELECT
      r.id,
      r.chunk_index,
      r.score_lexical,
      row_number() OVER (ORDER BY r.score_lexical DESC, r.chunk_index ASC)::int AS lex_rank
    FROM hearing_lex_ranked r
  ),
  lexical AS MATERIALIZED (
    SELECT l.id, l.chunk_index, l.score_lexical, l.lex_rank
    FROM issue_lex l
    UNION ALL
    SELECT h.id, h.chunk_index, h.score_lexical, h.lex_rank
    FROM hearing_lex h
  ),
  semantic AS MATERIALIZED (
    SELECT s.id, s.chunk_index, s.score_semantic, s.sem_rank
    FROM issue_sem s
    UNION ALL
    SELECT h.id, h.chunk_index, h.score_semantic, h.sem_rank
    FROM hearing_sem h
  ),
  fuse_ids AS (
    SELECT l.id FROM lexical l
    UNION
    SELECT s.id FROM semantic s
  ),
  fused_scores AS MATERIALIZED (
    SELECT
      k.id,
      coalesce(l.chunk_index, s.chunk_index) AS chunk_index,
      l.score_lexical::real AS score_lexical,
      s.score_semantic::real AS score_semantic,
      (
        coalesce(1.0 / (60.0 + l.lex_rank), 0.0)
        + coalesce(1.0 / (60.0 + s.sem_rank), 0.0)
      )::real AS score_fused
    FROM fuse_ids k
    LEFT JOIN lexical l ON l.id = k.id
    LEFT JOIN semantic s ON s.id = k.id
  ),
  fallback_scores AS (
    SELECT
      dc.id,
      dc.chunk_index,
      0::real AS score_lexical,
      NULL::real AS score_semantic,
      0::real AS score_fused
    FROM public.document_chunks dc
    JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
    CROSS JOIN params p
    WHERE NOT EXISTS (SELECT 1 FROM fused_scores)
      AND p.qemb IS NULL
      AND p.hearing_id IS NULL
      AND p.qtext IS NOT NULL
      AND dc.hearing_document_id IS NULL
      AND (p.issue_ids IS NULL OR dc.issue_id = ANY (p.issue_ids))
      AND (
        p.doc_kinds IS NULL
        OR coalesce(d.document_type, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
      AND (p.sesjon IS NULL OR coalesce(
        nullif(trim(i.detail_json->>'sak_sesjon'), ''),
        nullif(trim(i.detail_json->>'sesjon_id'), '')
      ) = p.sesjon)
      AND (p.komite IS NULL OR nullif(trim(i.detail_json->'komite'->>'navn'), '') = p.komite)
      AND (p.ferdig IS NULL OR i.ferdigbehandlet IS NOT DISTINCT FROM p.ferdig)
      AND (p.published_after IS NULL OR i.first_seen_at >= p.published_after)
      AND dc.content ILIKE '%' || left(p.qtext, 80) || '%'
    ORDER BY dc.chunk_index ASC
    LIMIT (SELECT k FROM params)
  ),
  top AS MATERIALIZED (
    SELECT
      x.id,
      x.chunk_index,
      x.score_lexical,
      x.score_semantic,
      x.score_fused
    FROM (
      SELECT fs.id, fs.chunk_index, fs.score_lexical, fs.score_semantic, fs.score_fused
      FROM fused_scores fs
      UNION ALL
      SELECT fb.id, fb.chunk_index, fb.score_lexical, fb.score_semantic, fb.score_fused
      FROM fallback_scores fb
    ) x
    ORDER BY x.score_fused DESC, x.chunk_index ASC
    LIMIT (SELECT k FROM params)
  )
  SELECT
    t.id,
    dc.issue_id,
    dc.hearing_id,
    dc.hearing_document_id,
    dc.document_id,
    CASE
      WHEN dc.hearing_document_id IS NOT NULL
      THEN coalesce(hd.title, dc.metadata->>'document_title')
      ELSE coalesce(d.title, dc.metadata->>'document_title')
    END AS document_title,
    CASE
      WHEN dc.hearing_document_id IS NOT NULL
      THEN coalesce(hd.kind, dc.metadata->>'document_kind')
      ELSE coalesce(d.document_type, dc.metadata->>'document_kind')
    END AS document_kind,
    CASE
      WHEN dc.hearing_document_id IS NOT NULL THEN hd.source_url
      ELSE d.source_url
    END AS source_url,
    t.chunk_index,
    dc.content,
    t.score_lexical,
    t.score_semantic,
    t.score_fused
  FROM top t
  INNER JOIN public.document_chunks dc ON dc.id = t.id
  LEFT JOIN public.stortinget_issue_documents d
    ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
  LEFT JOIN public.hearing_documents hd ON hd.id = dc.hearing_document_id
  ORDER BY t.score_fused DESC, t.chunk_index ASC;
$$;

REVOKE ALL ON FUNCTION public.search_chunks_hybrid(
  text,
  vector,
  text[],
  text[],
  text,
  text,
  boolean,
  timestamptz,
  text,
  int
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_chunks_hybrid(
  text,
  vector,
  text[],
  text[],
  text,
  text,
  boolean,
  timestamptz,
  text,
  int
) TO service_role;

COMMIT;