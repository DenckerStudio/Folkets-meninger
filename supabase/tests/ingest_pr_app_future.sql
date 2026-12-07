-- Integrasjonstest: ingest_pr_app_future (idempotens, skip, ukjent slug, authz).
DO $$
DECLARE
  v_slug text;
  v_item_status text;
  v_result jsonb;
  v_result2 jsonb;
  v_count int;
  v_id uuid;
  v_anon_ok boolean;
BEGIN
  IF to_regprocedure('public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean)') IS NULL THEN
    RAISE EXCEPTION 'ingest_pr_app_future.sql: forventet RPC ingest_pr_app_future';
  END IF;

  SELECT i.slug INTO v_slug
  FROM public.app_roadmap_items i
  WHERE i.status <> 'done'
  ORDER BY i.sort_order
  LIMIT 1;

  IF v_slug IS NULL THEN
    SELECT i.slug INTO v_slug FROM public.app_roadmap_items i LIMIT 1;
  END IF;

  IF v_slug IS NULL THEN
    RAISE EXCEPTION 'ingest_pr_app_future.sql: trenger minst ett veikartpunkt';
  END IF;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key = 'pr:99001';

  SET LOCAL ROLE service_role;
  v_result := public.ingest_pr_app_future(
    99001,
  'ci test pr',
    now(),
    'CI endringslogg',
    'Dette er en test av endringslogg-ingest fra CI med nok tegn.',
    ARRAY[v_slug, 'ukjent-slug-som-ikke-finnes'],
    'done',
    true
  );

  IF v_result->'changelog'->>'action' <> 'created' THEN
    RAISE EXCEPTION 'forventet created, fikk %', v_result->'changelog'->>'action';
  END IF;

  v_id := (v_result->'changelog'->>'id')::uuid;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'mangler changelog-id';
  END IF;

  SELECT count(*) INTO v_count FROM public.app_changelog_entries WHERE idempotency_key = 'pr:99001';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'forventet én changelog-rad, fant %', v_count;
  END IF;

  v_result2 := public.ingest_pr_app_future(
    99001,
  'ci test pr',
    now(),
    'CI endringslogg',
    'Dette er en test av endringslogg-ingest fra CI med nok tegn.',
    ARRAY[v_slug],
    'done',
    true
  );

  IF v_result2->'changelog'->>'action' <> 'unchanged' THEN
    RAISE EXCEPTION 'forventet unchanged på andre kall, fikk %', v_result2->'changelog'->>'action';
  END IF;

  SELECT count(*) INTO v_count FROM public.app_changelog_entries WHERE idempotency_key = 'pr:99001';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'idempotens: forventet fortsatt én rad, fant %', v_count;
  END IF;

  v_result := public.ingest_pr_app_future(
    99002,
  'skip',
    now(),
    NULL,
    NULL,
    '{}',
    'done',
    true
  );
  IF v_result->'changelog'->>'action' <> 'skipped' THEN
    RAISE EXCEPTION 'forventet skipped changelog, fikk %', v_result->'changelog'->>'action';
  END IF;

  IF jsonb_array_length(v_result->'roadmap') <> 0 THEN
    RAISE EXCEPTION 'forventet tom roadmap for skip-kall';
  END IF;

  v_result := public.ingest_pr_app_future(
    99003,
  'ukjent',
    now(),
    'Tittel',
    'Enda en testtekst med minst ti tegn for changelog.',
    ARRAY['absolutt-ukjent-slug-xyz'],
    'in_progress',
    true
  );
  IF (v_result->'roadmap'->0->>'found')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'forventet found=false for ukjent slug';
  END IF;

  UPDATE public.app_roadmap_items SET status = 'planned' WHERE slug = v_slug;

  v_result := public.ingest_pr_app_future(
    99004,
  'status',
    now(),
    NULL,
    NULL,
    ARRAY[v_slug],
    'in_progress',
    true
  );

  IF (v_result->'roadmap'->0->>'found')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'forventet found=true for kjent slug';
  END IF;
  IF v_result->'roadmap'->0->>'previous_status' <> 'planned' THEN
    RAISE EXCEPTION 'forventet previous_status planned, fikk %', v_result->'roadmap'->0->>'previous_status';
  END IF;
  IF v_result->'roadmap'->0->>'status' <> 'in_progress' THEN
    RAISE EXCEPTION 'forventet status in_progress';
  END IF;

  SELECT status INTO v_item_status FROM public.app_roadmap_items WHERE slug = v_slug;
  IF v_item_status <> 'in_progress' THEN
    RAISE EXCEPTION 'veikartstatus ble ikke oppdatert i tabellen';
  END IF;

  RESET ROLE;

  v_anon_ok := has_function_privilege('anon', 'public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean)', 'EXECUTE');
  IF v_anon_ok THEN
    RAISE EXCEPTION 'anon skal ikke kunne kjøre ingest_pr_app_future';
  END IF;
  IF has_function_privilege('authenticated', 'public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated skal ikke kunne kjøre ingest_pr_app_future';
  END IF;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:9900%';

  RAISE NOTICE 'ingest_pr_app_future.sql: ok';
END;
$$;