-- CI: manuell changelog — grants, ikke-admin-avslag, ingest med p_publish=true → utkast.
DO $$
DECLARE
  v_admin_id uuid := 'd4444444-4444-4444-8444-444444444401';
  v_user_id uuid := 'd5555555-5555-4555-8555-555555555501';
  v_ingest_proc regprocedure := 'public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean,text,text,text)';
  v_list_proc regprocedure := 'public.admin_list_unpublished_app_changelog_entries(uuid)';
  v_merge_proc regprocedure := 'public.admin_merge_app_changelog_entries(uuid,uuid[],text,text)';
  v_publish_proc regprocedure := 'public.admin_publish_app_changelog_entry(uuid,uuid)';
  v_discard_proc regprocedure := 'public.admin_discard_app_changelog_entry(uuid,uuid)';
  v_edit_proc regprocedure := 'public.admin_edit_app_changelog_entry(uuid,uuid,text,text)';
  v_result jsonb;
  v_id uuid;
  v_id2 uuid;
  v_merged_id uuid;
  v_pub text;
  v_published_at timestamptz;
  v_count int;
  v_prs integer[];
BEGIN
  IF to_regprocedure(v_list_proc::text) IS NULL THEN
    RAISE NOTICE 'admin_changelog_manual_publish.sql: hopper over (migrasjon ikke kjørt)';
    RETURN;
  END IF;

  FOREACH v_pub IN ARRAY ARRAY[
    v_list_proc::text,
    v_merge_proc::text,
    v_publish_proc::text,
    v_discard_proc::text,
    v_edit_proc::text,
    'public.admin_postpone_app_changelog_entry(uuid,uuid,timestamptz)'
  ] LOOP
    IF has_function_privilege('anon', v_pub, 'EXECUTE') THEN
      RAISE EXCEPTION 'anon skal ikke kunne kjøre %', v_pub;
    END IF;
    IF has_function_privilege('authenticated', v_pub, 'EXECUTE') THEN
      RAISE EXCEPTION 'authenticated skal ikke kunne kjøre %', v_pub;
    END IF;
    IF NOT has_function_privilege('service_role', v_pub, 'EXECUTE') THEN
      RAISE EXCEPTION 'service_role mangler EXECUTE på %', v_pub;
    END IF;
  END LOOP;

  IF to_regclass('auth.instances') IS NOT NULL THEN
    INSERT INTO auth.instances (id, raw_base_config, created_at, updated_at)
    SELECT '00000000-0000-0000-0000-000000000004'::uuid, '{}', now(), now()
    WHERE NOT EXISTS (SELECT 1 FROM auth.instances LIMIT 1);
  END IF;

  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at)
  VALUES
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_admin_id,
      'authenticated',
      'authenticated',
      'ci-changelog-admin@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    ),
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_user_id,
      'authenticated',
      'authenticated',
      'ci-changelog-user@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.users (id, email, name)
  VALUES
    (v_admin_id, 'ci-changelog-admin@folkets-meninger.test', 'CI changelog admin'),
    (v_user_id, 'ci-changelog-user@folkets-meninger.test', 'CI changelog user')
  ON CONFLICT (id) DO NOTHING;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:991%';

  BEGIN
    PERFORM public.admin_list_unpublished_app_changelog_entries(v_user_id);
    RAISE EXCEPTION 'ikke-admin skulle utløst Admin required';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      NULL;
  END;

  SET LOCAL ROLE service_role;

  v_result := public.ingest_pr_app_future(
    99101,
    'publiser likevel',
    timestamptz '2026-12-07T10:00:00Z',
    'Skal bli utkast',
    'Dette er en changelog fra CI som skal forbli utkast selv med p_publish true.',
    '{}',
    'done',
    true,
  'pr_field',
    NULL,
    'https://example.invalid/pr/99101'
  );

  IF v_result->'changelog'->>'action' <> 'created' THEN
    RAISE EXCEPTION 'forventet created, fikk %', v_result->'changelog'->>'action';
  END IF;

  v_id := (v_result->'changelog'->>'id')::uuid;
  SELECT publication_status INTO v_pub FROM public.app_changelog_entries WHERE id = v_id;
  IF v_pub <> 'draft' THEN
    RAISE EXCEPTION 'p_publish=true skal gi utkast, fikk %', v_pub;
  END IF;

  v_result := public.ingest_pr_app_future(
    99102,
    'andre utkast',
    timestamptz '2026-12-07T11:00:00Z',
    'Andre utkast tittel',
    'Andre utkast med tilstrekkelig tekstlengde for changelog-validering i CI.',
    '{}',
    'done',
    false,
    'pr_field',
    NULL,
    NULL
  );
  v_id2 := (v_result->'changelog'->>'id')::uuid;

  v_merged_id := public.admin_merge_app_changelog_entries(
    v_admin_id,
    ARRAY[v_id, v_id2],
    'Sammenslått endring fra CI',
    'Dette er den sammenslåtte changelog-teksten fra to PR-utkast i CI-testen.'
  );

  SELECT publication_status INTO v_pub FROM public.app_changelog_entries WHERE id = v_id;
  IF v_pub <> 'merged' THEN
    RAISE EXCEPTION 'kilde etter merge skal være merged';
  END IF;

  SELECT source_pr_numbers INTO v_prs FROM public.app_changelog_entries WHERE id = v_merged_id;
  IF v_prs IS NULL OR array_length(v_prs, 1) < 2 THEN
    RAISE EXCEPTION 'sammenslått rad skal ha source_pr_numbers';
  END IF;

  PERFORM public.admin_publish_app_changelog_entry(v_admin_id, v_merged_id);
  SELECT publication_status, published_at INTO v_pub, v_published_at
  FROM public.app_changelog_entries WHERE id = v_merged_id;
  IF v_pub <> 'published' OR v_published_at IS NULL THEN
    RAISE EXCEPTION 'publisering skal sette published_at';
  END IF;

  SELECT count(*) INTO v_count FROM public.admin_list_unpublished_app_changelog_entries(v_admin_id);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'etter publisering skal ingen upubliserte fra denne testen vises (fant %)', v_count;
  END IF;

  v_result := public.ingest_pr_app_future(
    99103,
    'forkast test',
    now(),
    'Skal forkastes',
    'Tekst som skal forkastes av admin i CI-test for manuell changelog.',
    '{}',
    'done',
    false,
    'pr_field',
    NULL,
    NULL
  );
  v_id := (v_result->'changelog'->>'id')::uuid;
  PERFORM public.admin_discard_app_changelog_entry(v_admin_id, v_id);
  SELECT publication_status INTO v_pub FROM public.app_changelog_entries WHERE id = v_id;
  IF v_pub <> 'discarded' THEN
    RAISE EXCEPTION 'forventet discarded';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.list_app_changelog_entries()
  WHERE id = v_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'forkastede skal skjules fra admin-liste';
  END IF;

  RESET ROLE;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:991%' OR id = v_merged_id;

  RAISE NOTICE 'admin_changelog_manual_publish.sql: ok';
END;
$$;