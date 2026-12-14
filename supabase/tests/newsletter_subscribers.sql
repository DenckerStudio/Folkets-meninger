-- Integrasjonstest: newsletter_subscribers (RLS, grants, status).
DO $$
DECLARE
  v_id uuid;
  v_status text;
BEGIN
  IF to_regclass('public.newsletter_subscribers') IS NULL THEN
    RAISE EXCEPTION 'newsletter_subscribers.sql: forventer public.newsletter_subscribers (20261214170000)';
  END IF;

  IF has_table_privilege('anon', 'public.newsletter_subscribers', 'SELECT') THEN
    RAISE EXCEPTION 'anon skal ikke ha SELECT på newsletter_subscribers';
  END IF;
  IF has_table_privilege('authenticated', 'public.newsletter_subscribers', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated skal ikke ha INSERT på newsletter_subscribers';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.newsletter_subscribers', 'UPDATE') THEN
    RAISE EXCEPTION 'service_role mangler UPDATE på newsletter_subscribers';
  END IF;

  SET LOCAL ROLE service_role;

  INSERT INTO public.newsletter_subscribers (
    email,
    status,
    confirmation_token_hash,
    confirmation_token_expires_at,
    unsubscribe_token_hash
  )
  VALUES (
    'ci-newsletter@example.com',
    'pending',
  '0000000000000000000000000000000000000000000000000000000000000001',
    now() + interval '48 hours',
  '0000000000000000000000000000000000000000000000000000000000000002'
  )
  RETURNING id, status INTO v_id, v_status;

  IF v_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'insert: forventet status pending, fikk %', v_status;
  END IF;

  RESET ROLE;
  DELETE FROM public.newsletter_subscribers WHERE id = v_id;
END;
$$;