-- Kun CI/lokal db-security harness. Aldri prod / ekte Supabase-prosjekt.
-- Kjøres bare fra scripts/run-prod-like-db-security.sh og run-local-db-security.sh med -v ci_harness=1.

\if :{?ci_harness}
\else
\echo 'SKIP search_chunks_hybrid_explain.sql (sett -v ci_harness=1; ikke kjør ad hoc mot prod)'
\quit
\endif

CREATE TEMP TABLE IF NOT EXISTS search_chunks_hybrid_explain_zero (embedding vector(1024));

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

-- Plan: semantisk gren (samme som search_chunks_hybrid) må bruke issue-HNSW, ikke seq scan.
-- SECURITY DEFINER gir Function Scan på hele hybrid-kallet — vi EXPLAIN-er ANN-delspørringene verbatim.
BEGIN;

DO $hybrid_plan$
DECLARE
  v_plan text := '';
  v_line record;
  v_zero vector(1024);
  v_long_query text :=
    'klima miljø forurensning politikk Norge parlamentet debatt lang tekst som ikke skal trigge content trgm';
  v_index_name text := 'document_chunks_embedding_v2_issue_hnsw_idx';
  v_case record;
BEGIN
  SELECT embedding INTO v_zero FROM search_chunks_hybrid_explain_zero LIMIT 1;
  IF v_zero IS NULL THEN
    RETURN;
  END IF;

  PERFORM set_config('hnsw.ef_search', '64', true);
  PERFORM set_config('hnsw.iterative_scan', 'relaxed_order', true);
  PERFORM set_config('enable_seqscan', 'off', true);
  PERFORM set_config('enable_bitmapscan', 'off', true);

  FOR v_case IN
    SELECT NULL::text[] AS issue_ids, 'open'::text AS branch
    UNION ALL
    SELECT ARRAY['hybrid-explain-issue']::text[] AS issue_ids, 'scoped'::text AS branch
  LOOP
    v_plan := '';
    IF v_case.issue_ids IS NULL THEN
      FOR v_line IN
        EXECUTE $ex$
          EXPLAIN (FORMAT TEXT)
          SELECT dc.id
          FROM public.document_chunks dc
          WHERE dc.hearing_document_id IS NULL
            AND dc.embedding_v2 IS NOT NULL
            AND dc.embedding_v2_status = 'ready'
          ORDER BY dc.embedding_v2 <=> $1::vector
          LIMIT 64
        $ex$
        USING v_zero
      LOOP
        v_plan := v_plan || v_line."QUERY PLAN" || E'\n';
      END LOOP;
    ELSE
      FOR v_line IN
        EXECUTE $ex$
          EXPLAIN (FORMAT TEXT)
          SELECT dc.id
          FROM public.document_chunks dc
          WHERE dc.issue_id = ANY ($2::text[])
            AND dc.hearing_document_id IS NULL
            AND dc.embedding_v2 IS NOT NULL
            AND dc.embedding_v2_status = 'ready'
          ORDER BY dc.embedding_v2 <=> $1::vector
          LIMIT 64
        $ex$
        USING v_zero, v_case.issue_ids
      LOOP
        v_plan := v_plan || v_line."QUERY PLAN" || E'\n';
      END LOOP;
    END IF;

    IF v_plan NOT ILIKE ('%' || v_index_name || '%') THEN
      RAISE EXCEPTION 'forventet % i ANN-plan (%), fikk: %', v_index_name, v_case.branch, left(v_plan, 800);
    END IF;

    IF v_plan ILIKE '%Seq Scan on%document_chunks%' THEN
      RAISE EXCEPTION 'forventet ingen seq scan på document_chunks (%), fikk: %', v_case.branch, left(v_plan, 800);
    END IF;
  END LOOP;

  v_plan := '';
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
    v_plan := v_plan || v_line."QUERY PLAN" || E'\n';
  END LOOP;

  IF v_plan ILIKE '%document_chunks_content_trgm_idx%' THEN
    RAISE EXCEPTION 'forventet ingen content_trgm_idx med embedding, fikk: %', left(v_plan, 800);
  END IF;
END $hybrid_plan$;

ROLLBACK;