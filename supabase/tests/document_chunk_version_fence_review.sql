-- CI-only regression for the review-only chunk version fence.
-- No production execution. The draft DDL is included inside this transaction
-- from the marker-delimited docs/architecture file via the CI harness.
-- All fixture data and the trigger are rolled back, even on success.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '2s';

INSERT INTO public.stortinget_issues (id, title, last_synced_at, ferdigbehandlet, detail_json)
VALUES ('fm-ci-chunk-version-fence', 'Synthetic fixture', now(), true, '{"sak_sesjon":"1999-2000"}'::jsonb);

DO $$
DECLARE
  old_id uuid;
  new_id uuid;
  result jsonb;
  vec text := '[' || repeat('0.001,',1023) || '0.001]';
BEGIN
  INSERT INTO public.document_chunks(issue_id, document_id, chunk_index, content, embedding_v2_claimed_by, embedding_v2_claimed_at)
  VALUES ('fm-ci-chunk-version-fence','before',0,'Old text','stale-worker',now()) RETURNING id INTO old_id;
  INSERT INTO public.document_chunks(issue_id, document_id, chunk_index, content)
  VALUES ('fm-ci-chunk-version-fence','before',0,'New text')
  ON CONFLICT(issue_id,document_id,chunk_index) DO UPDATE SET content=EXCLUDED.content
  RETURNING id INTO new_id;
  IF old_id <> new_id THEN RAISE EXCEPTION 'expected baseline reused UUID'; END IF;
  result := public.save_embeddings_v2(jsonb_build_array(jsonb_build_object('id',old_id::text,'embedding',vec)),
    'ci-fixture',false,'stale-worker',300);
  IF (result->>'saved')::int IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'baseline stale save was not reproduced: %',result;
  END IF;
END;
$$;

\i :review_ddl

DO $$
DECLARE
  old_id uuid;
  new_id uuid;
  result jsonb;
  vec text := '[' || repeat('0.001,',1023) || '0.001]';
  row_ public.document_chunks%ROWTYPE;
BEGIN
  INSERT INTO public.document_chunks(issue_id, document_id, chunk_index, content,
      embedding_v2_status, embedding_v2_attempts, embedding_v2_model, embedding_v2_at,
      embedding_v2_claimed_by, embedding_v2_claimed_at)
  VALUES ('fm-ci-chunk-version-fence','after',0,'Old text','pending',2,'old-model',now(),'stale-worker',now())
  RETURNING id INTO old_id;
  INSERT INTO public.document_chunks(issue_id, document_id, chunk_index, content)
  VALUES ('fm-ci-chunk-version-fence','after',0,'New text')
  ON CONFLICT(issue_id,document_id,chunk_index) DO UPDATE SET content=EXCLUDED.content
  RETURNING * INTO row_;
  new_id := row_.id;
  IF old_id = new_id OR row_.embedding_v2 IS NOT NULL OR row_.embedding_v2_status <> 'pending'
     OR row_.embedding_v2_attempts <> 0 OR row_.embedding_v2_model IS NOT NULL OR row_.embedding_v2_at IS NOT NULL
     OR row_.embedding_v2_claimed_at IS NOT NULL OR row_.embedding_v2_claimed_by IS NOT NULL THEN
    RAISE EXCEPTION 'changed content did not reset chunk version and embedding state';
  END IF;
  result := public.save_embeddings_v2(jsonb_build_array(jsonb_build_object('id',old_id::text,'embedding',vec)),
    'ci-fixture',false,'stale-worker',300);
  IF (result->>'saved')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'stale leased vector saved'; END IF;
  result := public.save_embeddings_v2(jsonb_build_array(jsonb_build_object('id',old_id::text,'embedding',vec)),
    'ci-fixture',true,NULL,300);
  IF (result->>'saved')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'stale force vector saved'; END IF;
  UPDATE public.document_chunks SET embedding_v2_claimed_by='new-worker',embedding_v2_claimed_at=now() WHERE id=new_id;
  UPDATE public.document_chunks SET content=content,metadata='{"synthetic":true}'::jsonb WHERE id=new_id
  RETURNING * INTO row_;
  IF row_.id IS DISTINCT FROM new_id OR row_.embedding_v2_claimed_by IS DISTINCT FROM 'new-worker' THEN
    RAISE EXCEPTION 'same content changed UUID or lease';
  END IF;
  result := public.save_embeddings_v2(jsonb_build_array(jsonb_build_object('id',new_id::text,'embedding',vec)),
    'ci-fixture',false,'new-worker',300);
  IF (result->>'saved')::int IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'new vector save rejected'; END IF;
  UPDATE public.document_chunks SET content=content,metadata='{"synthetic":false}'::jsonb WHERE id=new_id
  RETURNING * INTO row_;
  IF row_.id IS DISTINCT FROM new_id OR row_.embedding_v2 IS NULL OR row_.embedding_v2_status <> 'ready' THEN
    RAISE EXCEPTION 'same content lost ready vector';
  END IF;
END;
$$;
ROLLBACK;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.stortinget_issues WHERE id='fm-ci-chunk-version-fence')
    OR EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.document_chunks'::regclass
      AND tgname='invalidate_changed_document_chunk_embedding') THEN
    RAISE EXCEPTION 'review transaction leaked fixture or trigger';
  END IF;
END;
$$;
