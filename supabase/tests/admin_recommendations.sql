-- CI: admin recommendations — grants, admin gate, validation, idempotent upsert.
DO $$
DECLARE
  v_admin_id uuid := 'd4444444-4444-4444-8444-444444444404';
  v_non_admin_id uuid := 'd5555555-5555-4555-8555-555555555505';
  v_store_proc regprocedure := 'public.n8n_store_admin_recommendations(jsonb)';
  v_get_proc regprocedure := 'public.admin_get_latest_recommendations(uuid)';
  v_base_payload jsonb;
  v_result jsonb;
  v_run_count int;
BEGIN
  IF to_regprocedure(v_store_proc::text) IS NULL
    OR to_regprocedure(v_get_proc::text) IS NULL THEN
    RAISE NOTICE 'admin_recommendations.sql: hopper over (migrasjon ikke kjørt)';
    RETURN;
  END IF;

  IF has_function_privilege('anon', v_store_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon skal ikke kunne kjøre n8n_store_admin_recommendations';
  END IF;
  IF has_function_privilege('authenticated', v_store_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated skal ikke kunne kjøre n8n_store_admin_recommendations';
  END IF;
  IF NOT has_function_privilege('service_role', v_store_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role mangler EXECUTE på n8n_store_admin_recommendations';
  END IF;

  IF has_function_privilege('anon', v_get_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon skal ikke kunne kjøre admin_get_latest_recommendations';
  END IF;
  IF has_function_privilege('authenticated', v_get_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated skal ikke kunne kjøre admin_get_latest_recommendations';
  END IF;
  IF NOT has_function_privilege('service_role', v_get_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role mangler EXECUTE på admin_get_latest_recommendations';
  END IF;

  IF has_table_privilege('anon', 'public.admin_recommendation_runs', 'SELECT') THEN
    RAISE EXCEPTION 'anon skal ikke ha SELECT på admin_recommendation_runs';
  END IF;

  IF to_regclass('auth.instances') IS NOT NULL THEN
    INSERT INTO auth.instances (id, raw_base_config, created_at, updated_at)
    SELECT '00000000-0000-0000-0000-000000000002'::uuid, '{}', now(), now()
    WHERE NOT EXISTS (SELECT 1 FROM auth.instances LIMIT 1);
  END IF;

  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at)
  VALUES
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_admin_id,
      'authenticated',
      'authenticated',
      'ci-recommendations-admin@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    ),
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_non_admin_id,
      'authenticated',
      'authenticated',
      'ci-recommendations-user@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.users (id, email, name)
  VALUES
    (v_admin_id, 'ci-recommendations-admin@folkets-meninger.test', 'CI recommendations admin'),
    (v_non_admin_id, 'ci-recommendations-user@folkets-meninger.test', 'CI recommendations user')
  ON CONFLICT (id) DO NOTHING;

  BEGIN
    PERFORM public.admin_get_latest_recommendations(v_non_admin_id);
    RAISE EXCEPTION 'ikke-admin skulle utløst Admin required';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      NULL;
  END;

  v_base_payload := jsonb_build_object(
    'schema_version', 1,
    'generated_at', '2026-12-14T06:00:00+01:00',
    'run_date', '2026-12-14',
    'period_days', 7,
    'model', 'ci-test-model',
    'items', jsonb_build_array(
      jsonb_build_object(
        'kind', 'blog_topic',
        'title', 'Testtema',
        'reason', 'Testgrunn',
        'priority', 2,
        'metrics', jsonb_build_object('pageviews', 100, 'change_pct', 5),
        'links', jsonb_build_array(
          jsonb_build_object('label', 'Blogg', 'path', '/blogg/test')
        )
      )
    )
  );

  SET LOCAL ROLE service_role;

  BEGIN
    PERFORM public.n8n_store_admin_recommendations(
      v_base_payload || jsonb_build_object(
        'items', jsonb_build_array(
          (v_base_payload -> 'items' -> 0) || jsonb_build_object(
            'links', jsonb_build_array(jsonb_build_object('label', 'Ute', 'path', 'https://evil.example/x'))
          )
        )
      )
    );
    RAISE EXCEPTION 'ekstern URL i path skulle utløst 22023';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  BEGIN
    PERFORM public.n8n_store_admin_recommendations(
      v_base_payload || jsonb_build_object(
        'items', jsonb_build_array(
          (v_base_payload -> 'items' -> 0) || jsonb_build_object(
            'links', jsonb_build_array(jsonb_build_object('label', 'Proto', 'path', '//cdn.example/x'))
          )
        )
      )
    );
    RAISE EXCEPTION 'path med // skulle utløst 22023';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  BEGIN
    PERFORM public.n8n_store_admin_recommendations(
      v_base_payload || jsonb_build_object(
        'items', (
          SELECT jsonb_agg(
            jsonb_build_object(
              'kind', 'trend',
              'title', 'T' || g::text,
              'reason', 'R',
              'priority', 1
            )
          )
          FROM generate_series(1, 16) g
        )
      )
    );
    RAISE EXCEPTION '16 items skulle utløst 22023';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  BEGIN
    PERFORM public.n8n_store_admin_recommendations(
      v_base_payload || jsonb_build_object(
        'items', jsonb_build_array(
          (v_base_payload -> 'items' -> 0) || jsonb_build_object('kind', 'unknown_kind')
        )
      )
    );
    RAISE EXCEPTION 'feil kind skulle utløst 22023';
  EXCEPTION
    WHEN SQLSTATE '22023' THEN
      NULL;
  END;

  v_result := public.n8n_store_admin_recommendations(v_base_payload);
  IF v_result ->> 'id' IS NULL OR v_result ->> 'stored_at' IS NULL THEN
    RAISE EXCEPTION 'n8n_store skulle returnere id og stored_at';
  END IF;

  v_result := public.n8n_store_admin_recommendations(
    v_base_payload || jsonb_build_object('model', 'ci-test-model-replace')
  );
  SELECT count(*) INTO v_run_count FROM public.admin_recommendation_runs WHERE run_date = '2026-12-14'::date;
  IF v_run_count <> 1 THEN
    RAISE EXCEPTION 'forventet én rad for run_date etter upsert, fikk %', v_run_count;
  END IF;

  v_result := public.admin_get_latest_recommendations(v_admin_id);
  IF v_result IS NULL OR jsonb_array_length(v_result -> 'items') <> 1 THEN
    RAISE EXCEPTION 'admin_get_latest skulle returnere lagret rad';
  END IF;
  IF v_result ->> 'model' <> 'ci-test-model-replace' THEN
    RAISE EXCEPTION 'upsert skulle oppdatere model';
  END IF;

  RESET ROLE;

  DELETE FROM public.admin_recommendation_runs WHERE run_date = '2026-12-14'::date;
  DELETE FROM public.user_roles WHERE user_id = v_admin_id AND role = 'admin';
  DELETE FROM public.users WHERE id IN (v_admin_id, v_non_admin_id);
  DELETE FROM auth.users WHERE id IN (v_admin_id, v_non_admin_id);

  RAISE NOTICE 'admin_recommendations.sql: OK';
END;
$$;