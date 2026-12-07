-- Kun CI/lokal db-security harness. Aldri prod / ekte Supabase-prosjekt.
-- Kjøres bare fra scripts/run-prod-like-db-security.sh og run-local-db-security.sh med -v ci_harness=1.

\if :{?ci_harness}
\else
\echo 'SKIP search_chunks_hybrid_explain.sql (sett -v ci_harness=1; ikke kjør ad hoc mot prod)'
\quit
\endif

CREATE TEMP TABLE IF NOT EXISTS search_chunks_hybrid_explain_zero (embedding vector(1024));

CREATE OR REPLACE FUNCTION pg_temp.assert_open_ann_plan_ok(p_plan jsonb, p_index_name text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_node jsonb;
  v_hnsw_loops int := 0;
  v_hnsw_found boolean := false;
BEGIN
  FOR v_node IN
    SELECT jsonb_path_query(p_plan, '$.** ? (@."Node Type" == "Seq Scan" && @."Relation Name" == "document_chunks")')
  LOOP
    IF coalesce((v_node->>'Actual Loops')::int, 0) > 1 THEN
      RAISE EXCEPTION 'åpen ANN-plan: seq scan på document_chunks med Actual Loops=%', v_node->>'Actual Loops';
    END IF;
  END LOOP;

  FOR v_node IN
    SELECT jsonb_path_query(
      p_plan,
      '$.** ? (@."Index Name" == $name)'::jsonpath,
      jsonb_build_object('name', to_jsonb(p_index_name))
    )
  LOOP
    v_hnsw_found := true;
    v_hnsw_loops := greatest(v_hnsw_loops, coalesce((v_node->>'Actual Loops')::int, 0));
  END LOOP;

  IF NOT v_hnsw_found OR v_hnsw_loops <> 1 THEN
    RAISE EXCEPTION 'åpen ANN-plan: forventet Actual Loops=1 på %, fant=% loops=%', p_index_name, v_hnsw_found, v_hnsw_loops;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.assert_issue_lexical_plan_ok(p_plan jsonb, p_max_nested_loops int)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_node jsonb;
  v_loops int;
BEGIN
  FOR v_node IN
    SELECT jsonb_path_query(p_plan, '$.** ? (@."Node Type" == "Nested Loop")')
  LOOP
    v_loops := coalesce((v_node->>'Actual Loops')::int, 0);
    IF v_loops > p_max_nested_loops
      AND jsonb_path_exists(
        v_node,
        '$.Plans[*] ? (@."Relation Name" == "document_chunks")'::jsonpath
      )
    THEN
      RAISE EXCEPTION
        'leksikalsk FTS: nested loop over document_chunks med loops=% (maks %)',
        v_loops,
        p_max_nested_loops;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.assert_plan_no_disk_spill(p_plan jsonb, p_plan_text text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_node jsonb;
BEGIN
  IF p_plan_text ILIKE '%Disk:%' OR p_plan_text ILIKE '%external merge%' THEN
    RAISE EXCEPTION 'plan bruker disk (Disk:/external merge): %', left(p_plan_text, 1200);
  END IF;

  FOR v_node IN
    SELECT jsonb_path_query(p_plan, '$.** ? (@."Sort Method" != null)')
  LOOP
    IF (v_node->>'Sort Method') ILIKE '%external%' THEN
      RAISE EXCEPTION 'plan Sort Method external: %', v_node->>'Sort Method';
    END IF;
  END LOOP;
END;
$$;

DO $$
DECLARE
  v_fn regprocedure;
  v_rows int;
  v_zero vector(1024);
  v_query text := 'klima miljø forurensning';
  v_index_name text := 'document_chunks_embedding_v2_issue_hnsw_idx';
  v_score_type regtype;
  v_chunk_index_type regtype;
  v_id_type regtype;
BEGIN
  v_fn := to_regprocedure(
    'public.search_chunks_hybrid(text, vector, text[], text[], text, text, boolean, timestamptz, text, int)'
  );
  IF v_fn IS NULL THEN
    RAISE NOTICE 'search_chunks_hybrid_explain.sql: hopper over (mangler search_chunks_hybrid)';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'document_chunks'
      AND indexname = v_index_name
  ) THEN
    RAISE NOTICE 'search_chunks_hybrid_explain.sql: hopper over (mangler indeks %)', v_index_name;
    RETURN;
  END IF;

  SELECT array_fill(0::real, ARRAY[1024])::vector(1024) INTO v_zero;

  INSERT INTO public.stortinget_issues (id, title, last_synced_at, ferdigbehandlet, detail_json, first_seen_at)
  VALUES ('hybrid-explain-issue', 'Klima og miljø', now(), false, '{}'::jsonb, now())
  ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, first_seen_at = now();

  INSERT INTO public.document_chunks (
    issue_id,
    document_id,
    chunk_index,
    content,
    embedding_v2,
    embedding_v2_status
  )
  VALUES (
    'hybrid-explain-issue',
    'doc-hybrid-explain',
    0,
    'Dette dokumentet handler om klima, miljø og forurensning i Norge.',
    v_zero,
    'ready'
  )
  ON CONFLICT (issue_id, document_id, chunk_index) DO UPDATE SET
    content = EXCLUDED.content,
    embedding_v2 = EXCLUDED.embedding_v2,
    embedding_v2_status = EXCLUDED.embedding_v2_status;

  ANALYZE public.document_chunks;

  SELECT count(*)::int
  INTO v_rows
  FROM public.search_chunks_hybrid(
    v_query,
    v_zero,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    8
  );
  IF v_rows < 1 THEN
    RAISE EXCEPTION 'search_chunks_hybrid returnerte ingen rader (forventet minst 1)';
  END IF;

  SELECT
    pg_typeof(s.id),
    pg_typeof(s.chunk_index),
    pg_typeof(s.score_fused)
  INTO v_id_type, v_chunk_index_type, v_score_type
  FROM public.search_chunks_hybrid(
    v_query,
    v_zero,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    8
  ) AS s
  LIMIT 1;

  IF v_id_type IS DISTINCT FROM 'uuid'::regtype THEN
    RAISE EXCEPTION 'search_chunks_hybrid.id forventet uuid, fikk %', v_id_type;
  END IF;
  IF v_chunk_index_type IS DISTINCT FROM 'integer'::regtype THEN
    RAISE EXCEPTION 'search_chunks_hybrid.chunk_index forventet integer, fikk %', v_chunk_index_type;
  END IF;
  IF v_score_type IS DISTINCT FROM 'real'::regtype THEN
    RAISE EXCEPTION 'search_chunks_hybrid.score_fused forventet real, fikk %', v_score_type;
  END IF;

  DELETE FROM search_chunks_hybrid_explain_zero;
  INSERT INTO search_chunks_hybrid_explain_zero VALUES (v_zero);

  RAISE NOTICE 'search_chunks_hybrid_explain.sql: ok (rows=%)', v_rows;
END $$;

BEGIN;

DO $hybrid_plan$
DECLARE
  v_plan jsonb;
  v_zero vector(1024);
  v_long_query text :=
    'klima miljø forurensning politikk Norge parlamentet debatt lang tekst som ikke skal trigge content trgm';
  v_index_name text := 'document_chunks_embedding_v2_issue_hnsw_idx';
  v_hnsw_loops int := 0;
  v_plan_text text := '';
  v_plan_analyze_text text := '';
  v_line record;
  v_node jsonb;
BEGIN
  SELECT embedding INTO v_zero FROM search_chunks_hybrid_explain_zero LIMIT 1;
  IF v_zero IS NULL THEN
    RETURN;
  END IF;

  PERFORM set_config('hnsw.ef_search', '64', true);
  PERFORM set_config('hnsw.iterative_scan', 'relaxed_order', true);
  PERFORM set_config('enable_seqscan', 'off', true);
  PERFORM set_config('enable_bitmapscan', 'off', true);

  EXECUTE $ex$
    EXPLAIN (ANALYZE, FORMAT JSON)
    WITH ann AS MATERIALIZED (
      SELECT
        dc.id,
        (dc.embedding_v2 <=> $1::vector) AS dist
      FROM public.document_chunks dc
      WHERE dc.hearing_document_id IS NULL
        AND dc.embedding_v2 IS NOT NULL
        AND dc.embedding_v2_status = 'ready'
      ORDER BY dc.embedding_v2 <=> $1::vector
      LIMIT 64
    )
    SELECT
      dc.id
    FROM ann
    INNER JOIN public.document_chunks dc ON dc.id = ann.id
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    ORDER BY ann.dist ASC, dc.chunk_index ASC
    LIMIT 8
  $ex$
  INTO v_plan
  USING v_zero;

  PERFORM pg_temp.assert_open_ann_plan_ok(v_plan, v_index_name);

  EXECUTE $ex$
    EXPLAIN (ANALYZE, FORMAT JSON)
    WITH candidates AS MATERIALIZED (
      SELECT
        dc.id,
        dc.chunk_index,
        dc.embedding_v2
      FROM public.document_chunks dc
      INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
      WHERE dc.issue_id = ANY ($2::text[])
        AND dc.hearing_document_id IS NULL
        AND dc.embedding_v2 IS NOT NULL
        AND dc.embedding_v2_status = 'ready'
    )
    SELECT c.id
    FROM candidates c
    ORDER BY (1 - (c.embedding_v2 <=> $1::vector))::real DESC NULLS LAST, c.chunk_index ASC
    LIMIT 8
  $ex$
  INTO v_plan
  USING v_zero, ARRAY['hybrid-explain-issue']::text[];

  FOR v_node IN
    SELECT jsonb_path_query(
      v_plan,
      '$.** ? (@."Index Name" == $name)'::jsonpath,
      jsonb_build_object('name', to_jsonb(v_index_name))
    )
  LOOP
    v_hnsw_loops := greatest(v_hnsw_loops, coalesce((v_node->>'Actual Loops')::int, 0));
  END LOOP;

  IF v_hnsw_loops > 0 THEN
    RAISE EXCEPTION 'scoped plan skal ikke bruke issue HNSW (loops=%)', v_hnsw_loops;
  END IF;

  FOR v_line IN
    EXECUTE $ex$
      EXPLAIN (FORMAT TEXT)
      SELECT *
      FROM public.search_chunks_hybrid(
        $1,
        $2,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        8
      )
    $ex$
    USING v_long_query, v_zero
  LOOP
    v_plan_text := v_plan_text || v_line."QUERY PLAN" || E'\n';
  END LOOP;

  IF v_plan_text ILIKE '%document_chunks_content_trgm_idx%' THEN
    RAISE EXCEPTION 'forventet ingen content_trgm_idx med embedding, fikk: %', left(v_plan_text, 800);
  END IF;

  FOR v_line IN
    EXECUTE $ex$
      EXPLAIN (ANALYZE, FORMAT TEXT)
      SELECT *
      FROM public.search_chunks_hybrid(
        $1,
        $2,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        NULL,
        8
      )
    $ex$
    USING v_long_query, v_zero
  LOOP
    v_plan_analyze_text := v_plan_analyze_text || v_line."QUERY PLAN" || E'\n';
  END LOOP;

  EXECUTE $ex$
    EXPLAIN (ANALYZE, FORMAT JSON)
    SELECT *
    FROM public.search_chunks_hybrid(
      $1,
      $2,
      NULL,
      NULL,
      NULL,
      NULL,
      NULL,
      NULL,
      NULL,
      8
    )
  $ex$
  INTO v_plan
  USING v_long_query, v_zero;

  PERFORM pg_temp.assert_plan_no_disk_spill(v_plan, v_plan_analyze_text);

  EXECUTE $ex$
    EXPLAIN (ANALYZE, FORMAT JSON)
    WITH params AS (
      SELECT
        websearch_to_tsquery('norwegian', $1) AS tsq,
        to_tsquery('norwegian', 'forurensning:*') AS tsq_prefix,
        LEAST(8 * 3, 72)::int AS fts_prefetch_limit,
        LEAST(8 * 2, 48)::int AS branch_limit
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
      WHERE dc.hearing_document_id IS NULL
        AND (
          (p.tsq IS NOT NULL AND dc.tsv @@ p.tsq)
          OR (p.tsq_prefix IS NOT NULL AND dc.tsv @@ p.tsq_prefix)
        )
      ORDER BY score_lexical DESC, dc.chunk_index ASC
      LIMIT (SELECT fts_prefetch_limit FROM params)
    )
    SELECT r.id
    FROM issue_lex_fts_ranked r
    INNER JOIN public.document_chunks dc ON dc.id = r.id
    INNER JOIN public.stortinget_issues i ON i.id = dc.issue_id
    ORDER BY r.score_lexical DESC, r.chunk_index ASC
    LIMIT (SELECT branch_limit FROM params)
  $ex$
  INTO v_plan
  USING v_long_query;

  PERFORM pg_temp.assert_issue_lexical_plan_ok(v_plan, 72);
END $hybrid_plan$;

ROLLBACK;