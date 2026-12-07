-- Hybrid search v2: MATERIALIZED FTS id-cap before issue meta-join; fuse via UNION + LEFT JOIN (not FULL).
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
      set_config('pg_trgm.word_similarity_threshold', '0.6', true)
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
  issue_sem_open AS (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      coalesce(d.title, dc.metadata->>'document_title') AS document_title,
      coalesce(d.document_type, dc.metadata->>'document_kind') AS document_kind,
      d.source_url,
      (1 - ann.dist)::real AS score_semantic
    FROM issue_sem_ann_open ann
    INNER JOIN public.document_chunks dc ON dc.id = ann.id
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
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
    ORDER BY ann.dist ASC, dc.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_sem_scoped_candidates AS MATERIALIZED (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      dc.embedding_v2,
      coalesce(d.title, dc.metadata->>'document_title') AS document_title,
      coalesce(d.document_type, dc.metadata->>'document_kind') AS document_kind,
      d.source_url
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
  ),
  issue_sem_scoped AS (
    SELECT
      c.id,
      c.issue_id,
      c.hearing_id,
      c.hearing_document_id,
      c.document_id,
      c.chunk_index,
      c.content,
      c.document_title,
      c.document_kind,
      c.source_url,
      (1 - (c.embedding_v2 <=> query_embedding))::real AS score_semantic
    FROM issue_sem_scoped_candidates c
    ORDER BY (1 - (c.embedding_v2 <=> query_embedding))::real DESC NULLS LAST, c.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  issue_sem AS (
    SELECT
      s.id,
      s.issue_id,
      s.hearing_id,
      s.hearing_document_id,
      s.document_id,
      s.chunk_index,
      s.content,
      s.document_title,
      s.document_kind,
      s.source_url,
      s.score_semantic,
      row_number() OVER (ORDER BY s.score_semantic DESC NULLS LAST, s.chunk_index ASC)::int AS sem_rank
    FROM issue_sem_open s
    UNION ALL
    SELECT
      s.id,
      s.issue_id,
      s.hearing_id,
      s.hearing_document_id,
      s.document_id,
      s.chunk_index,
      s.content,
      s.document_title,
      s.document_kind,
      s.source_url,
      s.score_semantic,
      row_number() OVER (ORDER BY s.score_semantic DESC NULLS LAST, s.chunk_index ASC)::int AS sem_rank
    FROM issue_sem_scoped s
  ),
  issue_lex_fts_ranked AS MATERIALIZED (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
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
  issue_lex_fts_filtered AS (
    SELECT
      r.id,
      r.issue_id,
      r.hearing_id,
      r.hearing_document_id,
      r.document_id,
      r.chunk_index,
      r.score_lexical,
      dc.content,
      coalesce(d.title, dc.metadata->>'document_title') AS document_title,
      coalesce(d.document_type, dc.metadata->>'document_kind') AS document_kind,
      d.source_url
    FROM issue_lex_fts_ranked r
    INNER JOIN public.document_chunks dc ON dc.id = r.id
    INNER JOIN public.stortinget_issues i ON i.id = r.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = r.issue_id AND d.document_id = r.document_id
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
      f.issue_id,
      f.hearing_id,
      f.hearing_document_id,
      f.document_id,
      f.chunk_index,
      f.content,
      f.document_title,
      f.document_kind,
      f.source_url,
      f.score_lexical,
      row_number() OVER (ORDER BY f.score_lexical DESC, f.chunk_index ASC)::int AS lex_rank
    FROM issue_lex_fts_filtered f
  ),
  issue_lex_trgm_ranked AS (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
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
  issue_lex_trgm_filtered AS (
    SELECT
      r.id,
      r.issue_id,
      r.hearing_id,
      r.hearing_document_id,
      r.document_id,
      r.chunk_index,
      r.score_lexical,
      dc.content,
      coalesce(d.title, dc.metadata->>'document_title') AS document_title,
      coalesce(d.document_type, dc.metadata->>'document_kind') AS document_kind,
      d.source_url
    FROM issue_lex_trgm_ranked r
    INNER JOIN public.document_chunks dc ON dc.id = r.id
    INNER JOIN public.stortinget_issues i ON i.id = r.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = r.issue_id AND d.document_id = r.document_id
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
      f.issue_id,
      f.hearing_id,
      f.hearing_document_id,
      f.document_id,
      f.chunk_index,
      f.content,
      f.document_title,
      f.document_kind,
      f.source_url,
      f.score_lexical,
      row_number() OVER (ORDER BY f.score_lexical DESC, f.chunk_index ASC)::int AS lex_rank
    FROM issue_lex_trgm_filtered f
  ),
  issue_lex AS (
    SELECT
      u.id,
      u.issue_id,
      u.hearing_id,
      u.hearing_document_id,
      u.document_id,
      u.chunk_index,
      u.content,
      u.document_title,
      u.document_kind,
      u.source_url,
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
      (1 - (dc.embedding_v2 <=> query_embedding))::real AS score_semantic
    FROM public.document_chunks dc
    WHERE query_embedding IS NOT NULL
      AND nullif(btrim(coalesce(filter_hearing_id, '')), '') IS NOT NULL
      AND dc.hearing_id = nullif(btrim(coalesce(filter_hearing_id, '')), '')
      AND dc.embedding_v2 IS NOT NULL
      AND dc.embedding_v2_status = 'ready'
    ORDER BY dc.embedding_v2 <=> query_embedding
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_sem AS (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      coalesce(hd.title, dc.metadata->>'document_title') AS document_title,
      coalesce(hd.kind, dc.metadata->>'document_kind') AS document_kind,
      hd.source_url,
      a.score_semantic,
      row_number() OVER (ORDER BY a.score_semantic DESC NULLS LAST, dc.chunk_index ASC)::int AS sem_rank
    FROM hearing_sem_ann a
    INNER JOIN public.document_chunks dc ON dc.id = a.id
    INNER JOIN public.hearing_documents hd ON hd.id = dc.hearing_document_id
    CROSS JOIN params p
    WHERE p.hearing_id IS NOT NULL
      AND (
        p.doc_kinds IS NULL
        OR coalesce(hd.kind, dc.metadata->>'document_kind') = ANY (p.doc_kinds)
      )
    ORDER BY a.score_semantic DESC NULLS LAST, dc.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  ),
  hearing_lex_ranked AS MATERIALIZED (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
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
  hearing_lex_prefetch AS (
    SELECT
      r.id,
      r.issue_id,
      r.hearing_id,
      r.hearing_document_id,
      r.document_id,
      r.chunk_index,
      dc.content,
      coalesce(hd.title, dc.metadata->>'document_title') AS document_title,
      coalesce(hd.kind, dc.metadata->>'document_kind') AS document_kind,
      hd.source_url,
      r.score_lexical
    FROM hearing_lex_ranked r
    JOIN public.document_chunks dc ON dc.id = r.id
    JOIN public.hearing_documents hd ON hd.id = dc.hearing_document_id
  ),
  hearing_lex AS (
    SELECT
      h.*,
      row_number() OVER (ORDER BY h.score_lexical DESC, h.chunk_index ASC)::int AS lex_rank
    FROM hearing_lex_prefetch h
  ),
  lexical AS (
    SELECT * FROM issue_lex
    UNION ALL
    SELECT * FROM hearing_lex
  ),
  semantic AS (
    SELECT
      s.id,
      s.issue_id,
      s.hearing_id,
      s.hearing_document_id,
      s.document_id,
      s.chunk_index,
      s.content,
      s.document_title,
      s.document_kind,
      s.source_url,
      s.score_semantic,
      s.sem_rank
    FROM issue_sem s
    UNION ALL
    SELECT
      h.id,
      h.issue_id,
      h.hearing_id,
      h.hearing_document_id,
      h.document_id,
      h.chunk_index,
      h.content,
      h.document_title,
      h.document_kind,
      h.source_url,
      h.score_semantic,
      h.sem_rank
    FROM hearing_sem h
  ),
  fuse_ids AS (
    SELECT l.id FROM lexical l
    UNION
    SELECT s.id FROM semantic s
  ),
  fused AS (
    SELECT
      k.id,
      coalesce(l.issue_id, s.issue_id) AS issue_id,
      coalesce(l.hearing_id, s.hearing_id) AS hearing_id,
      coalesce(l.hearing_document_id, s.hearing_document_id) AS hearing_document_id,
      coalesce(l.document_id, s.document_id) AS document_id,
      coalesce(l.chunk_index, s.chunk_index) AS chunk_index,
      coalesce(l.content, s.content) AS content,
      coalesce(l.document_title, s.document_title) AS document_title,
      coalesce(l.document_kind, s.document_kind) AS document_kind,
      coalesce(l.source_url, s.source_url) AS source_url,
      l.score_lexical::real,
      s.score_semantic::real,
      (
        coalesce(1.0 / (60.0 + l.lex_rank), 0.0)
        + coalesce(1.0 / (60.0 + s.sem_rank), 0.0)
      )::real AS score_fused
    FROM fuse_ids k
    LEFT JOIN lexical l ON l.id = k.id
    LEFT JOIN semantic s ON s.id = k.id
  ),
  fallback AS (
    SELECT
      dc.id,
      dc.issue_id,
      dc.hearing_id,
      dc.hearing_document_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      coalesce(d.title, dc.metadata->>'document_title') AS document_title,
      coalesce(d.document_type, dc.metadata->>'document_kind') AS document_kind,
      d.source_url,
      0::real AS score_lexical,
      NULL::real AS score_semantic,
      0::real AS score_fused
    FROM public.document_chunks dc
    JOIN public.stortinget_issues i ON i.id = dc.issue_id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id AND d.document_id = dc.document_id
    CROSS JOIN params p
    WHERE NOT EXISTS (SELECT 1 FROM fused)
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
  )
  SELECT
    f.id,
    f.issue_id,
    f.hearing_id,
    f.hearing_document_id,
    f.document_id,
    f.document_title,
    f.document_kind,
    f.source_url,
    f.chunk_index,
    f.content,
    f.score_lexical,
    f.score_semantic,
    f.score_fused
  FROM (
    SELECT * FROM fused
    UNION ALL
    SELECT * FROM fallback
  ) f
  ORDER BY f.score_fused DESC, f.chunk_index ASC
  LIMIT (SELECT k FROM params);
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