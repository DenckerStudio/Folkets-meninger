-- Integrasjonstest: ingest_pr_app_future (idempotens, admin-lås, status, authz, validering).
DO $$
DECLARE
  v_slug text;
  v_admin_id uuid := 'd1111111-1111-4111-8111-111111111101';
  v_item_status text;
  v_result jsonb;
  v_result2 jsonb;
  v_count int;
  v_id uuid;
  v_pub text;
  v_review_note text;
  v_ingest_source text;
  v_proc regprocedure := 'public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean,text,text,text)';
BEGIN
  IF to_regprocedure(v_proc::text) IS NULL THEN
    RAISE EXCEPTION 'ingest_pr_app_future.sql: forventet RPC ingest_pr_app_future';
  END IF;

  IF to_regprocedure('public.list_app_roadmap_items_for_ingest()') IS NULL THEN
    RAISE EXCEPTION 'mangler list_app_roadmap_items_for_ingest';
  END IF;

  SELECT i.slug INTO v_slug FROM public.app_roadmap_items i ORDER BY i.sort_order LIMIT 1;
  IF v_slug IS NULL THEN
    RAISE EXCEPTION 'ingest_pr_app_future.sql: trenger minst ett veikartpunkt';
  END IF;

  IF to_regclass('auth.instances') IS NOT NULL THEN
    INSERT INTO auth.instances (id, raw_base_config, created_at, updated_at)
    SELECT '00000000-0000-0000-0000-000000000001'::uuid, '{}', now(), now()
    WHERE NOT EXISTS (SELECT 1 FROM auth.instances LIMIT 1);
  END IF;

  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at)
  VALUES (
    (SELECT id FROM auth.instances LIMIT 1),
    v_admin_id,
    'authenticated',
    'authenticated',
    'ci-ingest-admin@folkets-meninger.test',
    '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.users (id, email, name)
  VALUES (
    v_admin_id,
    'ci-ingest-admin@folkets-meninger.test',
    'CI ingest admin'
  )
  ON CONFLICT (id) DO NOTHING;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:990%';

  SET LOCAL ROLE service_role;

  IF (SELECT count(*) FROM public.list_app_roadmap_items_for_ingest()) < 1 THEN
    RAISE EXCEPTION 'list_app_roadmap_items_for_ingest skal returnere rader';
  END IF;

  v_result := public.ingest_pr_app_future(
    99001,
    'ci test pr',
    now(),
    'CI endringslogg',
    'Dette er en test av endringslogg-ingest fra CI med nok tegn.',
    ARRAY[v_slug],
    'done',
    true,
    'pr_field',
    NULL,
    NULL
  );

  IF v_result->'changelog'->>'action' <> 'created' THEN
    RAISE EXCEPTION 'forventet created, fikk %', v_result->'changelog'->>'action';
  END IF;

  v_id := (v_result->'changelog'->>'id')::uuid;

  v_result2 := public.ingest_pr_app_future(
    99001,
    'ci test pr',
    now(),
    'CI endringslogg',
    'Dette er en test av endringslogg-ingest fra CI med nok tegn.',
    ARRAY[v_slug],
    'done',
    true,
    'pr_field',
    NULL,
    NULL
  );

  IF v_result2->'changelog'->>'action' <> 'unchanged' THEN
    RAISE EXCEPTION 'forventet unchanged på andre kall, fikk %', v_result2->'changelog'->>'action';
  END IF;

  SELECT count(*) INTO v_count FROM public.app_changelog_entries WHERE idempotency_key = 'pr:99001';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'idempotens: forventet én rad, fant %', v_count;
  END IF;

  PERFORM public.update_app_changelog_entry(
    v_admin_id,
    v_id,
    'Admin-tittel etter redigering',
    'Dette er en admin-redigert changelog-tekst med nok tegn til å være gyldig.',
    false
  );

  v_result := public.ingest_pr_app_future(
    99001,
    'ci test pr',
    now(),
    'CI endringslogg',
    'Dette er en test av endringslogg-ingest fra CI med nok tegn.',
    ARRAY[v_slug],
    'done',
    true,
    'pr_field',
    NULL,
    NULL
  );

  IF v_result->'changelog'->>'action' <> 'unchanged' THEN
    RAISE EXCEPTION 'forventet unchanged etter admin-redigering, fikk %', v_result->'changelog'->>'action';
  END IF;

  SELECT publication_status INTO v_pub FROM public.app_changelog_entries WHERE id = v_id;
  IF v_pub <> 'draft' THEN
    RAISE EXCEPTION 'admin avpublisering skulle stå som draft, fikk %', v_pub;
  END IF;

  SELECT publication_status INTO v_pub FROM public.app_changelog_entries WHERE idempotency_key = 'pr:99001';
  IF v_pub <> 'draft' THEN
    RAISE EXCEPTION 'ingest med p_publish=true skal aldri publisere (forventet draft, fikk %)', v_pub;
  END IF;

  v_result := public.ingest_pr_app_future(
    99001,
    'ci test pr',
    now(),
    'Admin-tittel etter redigering',
    'Dette er en admin-redigert changelog-tekst med nok tegn til å være gyldig.',
    ARRAY[v_slug],
    'done',
    true,
    'pr_field',
    NULL,
    NULL
  );

  IF v_result->'changelog'->>'action' <> 'unchanged' THEN
    RAISE EXCEPTION 'ingest skal ikke republisere admin-avpublisert, fikk %', v_result->'changelog'->>'action';
  END IF;

  DELETE FROM public.app_changelog_entries WHERE id = v_id;

  v_result := public.ingest_pr_app_future(
    99005,
    'ai draft',
    now(),
    'Utkast fra ingest',
    'Dette er en testtekst som skal forbli utkast når kilde er ai.',
    '{}',
    'done',
    true,
    'ai',
    'Trenger manuell gjennomgang',
    'https://example.invalid/pr/99005'
  );

  SELECT publication_status, review_note, ingest_source
  INTO v_pub, v_review_note, v_ingest_source
  FROM public.app_changelog_entries
  WHERE idempotency_key = 'pr:99005';

  IF v_pub <> 'draft' THEN
    RAISE EXCEPTION 'p_source=ai skal aldri auto-publisere';
  END IF;
  IF v_ingest_source <> 'ai' THEN
    RAISE EXCEPTION 'forventet ingest_source ai';
  END IF;
  IF v_review_note IS DISTINCT FROM 'Trenger manuell gjennomgang' THEN
    RAISE EXCEPTION 'review_note ble ikke lagret';
  END IF;

  UPDATE public.app_roadmap_items SET status = 'done' WHERE slug = (
    SELECT slug FROM public.app_roadmap_items ORDER BY sort_order LIMIT 1
  );

  SELECT slug INTO v_slug FROM public.app_roadmap_items WHERE status = 'done' LIMIT 1;

  v_result := public.ingest_pr_app_future(
    99006,
    'status',
    now(),
    NULL,
    NULL,
    ARRAY[v_slug],
    'in_progress',
    false,
    'pr_field',
    NULL,
    NULL
  );

  IF coalesce((v_result->'roadmap'->0->>'status_blocked')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'forventet status_blocked ved done -> in_progress';
  END IF;

  SELECT status INTO v_item_status FROM public.app_roadmap_items WHERE slug = v_slug;
  IF v_item_status <> 'done' THEN
    RAISE EXCEPTION 'status skal forbli done etter blokkert tilbakegang';
  END IF;

  BEGIN
    PERFORM public.ingest_pr_app_future(
      99007,
      'bad',
      now(),
      NULL,
      NULL,
      ARRAY['Ugyldig_Slug'],
      'done',
      false,
      'pr_field',
      NULL,
      NULL
    );
    RAISE EXCEPTION 'ugyldig slug skulle kastet exception';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  BEGIN
    PERFORM public.ingest_pr_app_future(
      99008,
      'bad-src',
      now(),
      'Tittel',
      'Gyldig body med nok tegn for changelog-linjen.',
      '{}',
      'done',
      false,
      'unknown',
      NULL,
      NULL
    );
    RAISE EXCEPTION 'ugyldig p_source skulle kastet exception';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  RESET ROLE;

  IF has_function_privilege('anon', v_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon skal ikke kunne kjøre ingest_pr_app_future';
  END IF;
  IF has_function_privilege('authenticated', v_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated skal ikke kunne kjøre ingest_pr_app_future';
  END IF;
  IF has_function_privilege('anon', 'public.list_app_roadmap_items_for_ingest()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon skal ikke kunne liste slug-er for ingest';
  END IF;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:990%';

  RAISE NOTICE 'ingest_pr_app_future.sql: ok';
END;
$$;