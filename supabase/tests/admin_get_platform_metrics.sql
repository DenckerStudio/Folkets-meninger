-- CI: admin_get_platform_metrics grants, admin gate, and aggregate shape.
DO $$
DECLARE
  v_admin_id uuid := 'd2222222-2222-4222-8222-222222222202';
  v_non_admin_id uuid := 'd3333333-3333-4333-8333-333333333303';
  v_proc regprocedure := 'public.admin_get_platform_metrics(uuid, integer)';
  v_result jsonb;
  v_series_len int;
BEGIN
  IF to_regprocedure(v_proc::text) IS NULL THEN
    RAISE NOTICE 'admin_get_platform_metrics.sql: hopper over (migrasjon ikke kjørt)';
    RETURN;
  END IF;

  IF has_function_privilege('anon', v_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon skal ikke kunne kjøre admin_get_platform_metrics';
  END IF;
  IF has_function_privilege('authenticated', v_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated skal ikke kunne kjøre admin_get_platform_metrics';
  END IF;
  IF NOT has_function_privilege('service_role', v_proc::text, 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role mangler EXECUTE på admin_get_platform_metrics';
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
      'ci-platform-admin@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    ),
    (
      (SELECT id FROM auth.instances LIMIT 1),
      v_non_admin_id,
      'authenticated',
      'authenticated',
      'ci-platform-user@folkets-meninger.test',
      '$2a$10$PznFIrLXp7kIyf2uABqafeNHEMakoAameoJrJJx7qH6xwfdEecy12',
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.users (id, email, name)
  VALUES
    (v_admin_id, 'ci-platform-admin@folkets-meninger.test', 'CI platform admin'),
    (v_non_admin_id, 'ci-platform-user@folkets-meninger.test', 'CI platform user')
  ON CONFLICT (id) DO NOTHING;

  BEGIN
    PERFORM public.admin_get_platform_metrics(v_non_admin_id, 7);
    RAISE EXCEPTION 'ikke-admin skulle utløst Admin required';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      NULL;
  END;

  SET LOCAL ROLE service_role;
  v_result := public.admin_get_platform_metrics(v_admin_id, 7);

  IF jsonb_typeof(v_result -> 'metrics') <> 'object' THEN
    RAISE EXCEPTION 'metrics skal være et objekt';
  END IF;
  IF jsonb_typeof(v_result -> 'metrics' -> 'users') <> 'object' THEN
    RAISE EXCEPTION 'metrics.users skal finnes';
  END IF;

  v_series_len := jsonb_array_length(v_result -> 'series');
  IF v_series_len <> 7 THEN
    RAISE EXCEPTION 'forventet 7 seriepunkter for 7-dagers periode, fikk %', v_series_len;
  END IF;

  RESET ROLE;

  DELETE FROM public.user_roles WHERE user_id = v_admin_id AND role = 'admin';
  DELETE FROM public.users WHERE id IN (v_admin_id, v_non_admin_id);
  DELETE FROM auth.users WHERE id IN (v_admin_id, v_non_admin_id);

  RAISE NOTICE 'admin_get_platform_metrics.sql: OK';
END;
$$;