-- CI: fresh (48h) chunks claimed before older backlog at same issue tier.

DO $$
DECLARE
  v_old_issue text := 'embed-v2-fresh-old';
  v_new_issue text := 'embed-v2-fresh-new';
  v_doc text := 'doc-fresh';
  v_old_id uuid;
  v_new_id uuid;
  v_claimed_id uuid;
BEGIN
  IF to_regprocedure('public.n8n_claim_chunks_missing_v2(text,int,text,int)') IS NULL THEN
    RAISE NOTICE 'embedding_v2_claim_fresh_priority.sql: hopper over (claim RPC mangler)';
    RETURN;
  END IF;

  IF (
    SELECT pg_get_functiondef('public.n8n_claim_chunks_missing_v2(text,int,text,int)'::regprocedure)
  ) NOT ILIKE '%v_fresh_cutoff%' THEN
    RAISE NOTICE 'embedding_v2_claim_fresh_priority.sql: hopper over (20261207140000 ikke kjørt)';
    RETURN;
  END IF;

  INSERT INTO public.stortinget_issues (id, title, last_synced_at, ferdigbehandlet, detail_json)
  VALUES
    (v_old_issue, 'Old backlog', now() - interval '60 days', true, '{"sak_sesjon":"1999-2000"}'::jsonb),
    (v_new_issue, 'Fresh ingest', now(), true, '{"sak_sesjon":"1999-2000"}'::jsonb)
  ON CONFLICT (id) DO UPDATE SET
    last_synced_at = EXCLUDED.last_synced_at,
    ferdigbehandlet = EXCLUDED.ferdigbehandlet,
    detail_json = EXCLUDED.detail_json;

  UPDATE public.stortinget_issues
  SET last_updated_at = now() - interval '60 days'
  WHERE id IN (v_old_issue, v_new_issue);

  INSERT INTO public.stortinget_issue_documents (issue_id, document_id, title, document_type, ingest_status, chunks_status)
  VALUES
    (v_old_issue, v_doc, 'Old', 'innstilling', 'ready', 'pending'),
    (v_new_issue, v_doc, 'New', 'innstilling', 'ready', 'pending')
  ON CONFLICT DO NOTHING;

  DELETE FROM public.document_chunks WHERE issue_id IN (v_old_issue, v_new_issue);

  INSERT INTO public.document_chunks (
    issue_id,
    document_id,
    chunk_index,
    content,
    embedding_v2_status,
    created_at
  )
  VALUES (
    v_old_issue,
    v_doc,
    0,
    'old backlog chunk',
    'pending',
    now() - interval '90 days'
  )
  RETURNING id INTO v_old_id;

  INSERT INTO public.document_chunks (
    issue_id,
    document_id,
    chunk_index,
    content,
    embedding_v2_status,
    created_at
  )
  VALUES (
    v_new_issue,
    v_doc,
    0,
    'fresh chunk',
    'pending',
    now()
  )
  RETURNING id INTO v_new_id;

  SELECT c.id
  INTO v_claimed_id
  FROM public.n8n_claim_chunks_missing_v2('background', 1, 'fresh-priority-test', 300) c
  LIMIT 1;

  IF v_claimed_id IS DISTINCT FROM v_new_id THEN
    RAISE EXCEPTION 'fresh priority: forventet ny chunk %, fikk % (gammel %)',
      v_new_id, v_claimed_id, v_old_id;
  END IF;

  PERFORM public.n8n_release_embedding_v2_claims('fresh-priority-test');

  DELETE FROM public.document_chunks WHERE issue_id IN (v_old_issue, v_new_issue);
  DELETE FROM public.stortinget_issue_documents WHERE issue_id IN (v_old_issue, v_new_issue);
  DELETE FROM public.stortinget_issues WHERE id IN (v_old_issue, v_new_issue);
END;
$$;