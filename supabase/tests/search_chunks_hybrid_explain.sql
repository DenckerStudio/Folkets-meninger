-- CI: search_chunks_hybrid kjører og vektorgren kan bruke HNSW på små seed-data.
DO $$
DECLARE
  v_fn regprocedure;
  v_rows int;
  v_plan text;
  v_zero vector(1024);
  v_query text := 'klima miljø forurensning';
BEGIN
  v_fn := to_regprocedure(
    'public.search_chunks_hybrid(text, vector, text[], text[], text, text, boolean, timestamptz, text, int)'
  );
  IF v_fn IS NULL THEN
    RAISE NOTICE 'search_chunks_hybrid_explain.sql: hopper over (mangler migrasjon 20261207150000)';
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

  EXECUTE $ex$
    EXPLAIN (FORMAT TEXT)
    SELECT dc.id
    FROM public.document_chunks dc
    WHERE dc.hearing_document_id IS NULL
      AND dc.embedding_v2 IS NOT NULL
      AND coalesce(dc.embedding_v2_status, '') = 'ready'
    ORDER BY dc.embedding_v2 <=> $1::vector
    LIMIT 16
  $ex$
  INTO v_plan
  USING v_zero;

  IF v_plan NOT ILIKE '%document_chunks_embedding_v2%hnsw%' THEN
    RAISE EXCEPTION 'forventet HNSW-indeks i EXPLAIN for issue-vektor, fikk: %', left(v_plan, 500);
  END IF;

  RAISE NOTICE 'search_chunks_hybrid_explain.sql: ok (rows=%)', v_rows;
END $$;