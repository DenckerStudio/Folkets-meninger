-- CI: redigere og avpublisere publiserte changelog-oppføringer + ingest republiserer ikke.
DO $$
DECLARE
  v_admin_id uuid := 'd6666666-6666-4666-8666-666666666601';
  v_user_id uuid := 'd7777777-7777-4777-8777-777777777701';
  v_list_proc regprocedure := 'public.admin_list_published_app_changelog_entries(uuid)';
  v_edit_proc regprocedure := 'public.admin_edit_published_app_changelog_entry(uuid,uuid,text,text)';
  v_unpub_proc regprocedure := 'public.admin_unpublish_app_changelog_entry(uuid,uuid)';
  v_ingest_proc regprocedure := 'public.ingest_pr_app_future(int,text,timestamptz,text,text,text[],text,boolean,text,text,text)';
  v_id uuid;
  v_pub text;
  v_published_at timestamptz;
  v_published_at_before timestamptz;
  v_count int;
  v_result jsonb;
  v_title text;
  v_has_admin_edit boolean;
  v_has_unpublished boolean;
BEGIN
  IF to_regprocedure(v_list_proc::text) IS NULL THEN
    RAISE NOTICE 'admin_changelog_published_edit.sql: hopper over (migrasjon ikke kjørt)';
    RETURN;
  END IF;

  FOREACH v_pub IN ARRAY ARRAY[
    v_list_proc::text,
    v_edit_proc::text,
    v_unpub_proc::text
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
      'ci-changelog-pub-admin@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    ),
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_user_id,
      'authenticated',
      'authenticated',
      'ci-changelog-pub-user@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.users (id, email, name)
  VALUES
    (v_admin_id, 'ci-changelog-pub-admin@folkets-meninger.test', 'CI changelog pub admin'),
    (v_user_id, 'ci-changelog-pub-user@folkets-meninger.test', 'CI changelog pub user')
  ON CONFLICT (id) DO NOTHING;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:992%';

  BEGIN
    PERFORM public.admin_list_published_app_changelog_entries(v_user_id);
    RAISE EXCEPTION 'ikke-admin skulle utløst Admin required';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      NULL;
  END;

  SET LOCAL ROLE service_role;

  v_result := public.ingest_pr_app_future(
    99201,
    'publisert rediger test',
    timestamptz '2026-12-14T10:00:00Z',
    'Original publisert tittel',
    'Original publisert brødtekst med tilstrekkelig lengde for changelog-validering.',
    '{}',
    'done',
    false,
    'pr_field',
    NULL,
    NULL
  );
  v_id := (v_result->'changelog'->>'id')::uuid;
  PERFORM public.admin_publish_app_changelog_entry(v_admin_id, v_id);

  SELECT published_at INTO v_published_at_before
  FROM public.app_changelog_entries WHERE id = v_id;

  PERFORM public.admin_edit_published_app_changelog_entry(
    v_admin_id,
    v_id,
    'Redigert publisert tittel',
    'Redigert publisert brødtekst som beholdes på den offentlige siden uten ny dato.'
  );

  SELECT title, published_at, admin_edited_at IS NOT NULL
  INTO v_title, v_published_at, v_has_admin_edit
  FROM public.app_changelog_entries WHERE id = v_id;

  IF v_title <> 'Redigert publisert tittel' THEN
    RAISE EXCEPTION 'redigering av publisert skal oppdatere tittel';
  END IF;
  IF v_published_at IS DISTINCT FROM v_published_at_before THEN
    RAISE EXCEPTION 'redigering av publisert skal ikke endre published_at';
  END IF;
  IF NOT v_has_admin_edit THEN
    RAISE EXCEPTION 'redigering av publisert skal sette admin_edited_at';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.list_public_app_changelog_entries()
  WHERE id = v_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'redigert publisert oppføring skal fortsatt være offentlig';
  END IF;

  PERFORM public.admin_unpublish_app_changelog_entry(v_admin_id, v_id);
  SELECT publication_status, published_at, unpublished_at IS NOT NULL
  INTO v_pub, v_published_at, v_has_unpublished
  FROM public.app_changelog_entries WHERE id = v_id;

  IF v_pub <> 'draft' OR v_published_at IS NOT NULL THEN
    RAISE EXCEPTION 'avpublisering skal gi utkast uten published_at';
  END IF;
  IF NOT v_has_unpublished THEN
    RAISE EXCEPTION 'avpublisering skal sette unpublished_at';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.list_public_app_changelog_entries()
  WHERE id = v_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'avpublisert oppføring skal skjules fra offentlig liste';
  END IF;

  v_result := public.ingest_pr_app_future(
    99201,
    'forsøk republisering',
    timestamptz '2026-12-14T11:00:00Z',
    'Ingest skal ikke ta over',
    'Denne nye teksten fra ingest skal ikke overskrive en avpublisert oppføring i det hele tatt.',
    '{}',
    'done',
    true,
    'pr_field',
  NULL,
    NULL
  );

  IF v_result->'changelog'->>'action' <> 'unchanged' THEN
    RAISE EXCEPTION 'ingest skal ikke endre avpublisert oppføring, fikk %', v_result->'changelog'->>'action';
  END IF;

  SELECT title INTO v_title FROM public.app_changelog_entries WHERE id = v_id;
  IF v_title <> 'Redigert publisert tittel' THEN
    RAISE EXCEPTION 'ingest skal ikke overskrive tittel etter avpublisering';
  END IF;

  SELECT count(*) INTO v_count FROM public.admin_list_published_app_changelog_entries(v_admin_id);
  IF v_count < 0 THEN
    RAISE EXCEPTION 'liste over publiserte skal være gyldig';
  END IF;

  RESET ROLE;

  DELETE FROM public.app_changelog_entries WHERE idempotency_key LIKE 'pr:992%';

  RAISE NOTICE 'admin_changelog_published_edit.sql: ok';
END;
$$;