-- Manual release after client compatibility checks. Keep existing RLS and RPCs.
BEGIN;
SET LOCAL lock_timeout = '5s';

REVOKE SELECT ON TABLE public.polls FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.polls TO service_role;

DO $$
DECLARE
  -- Fixed identifiers from POLL_LIST_SELECT in lib/polls/service.ts.
  allowed CONSTANT name[] := ARRAY[
    'id', 'track', 'status', 'title', 'neutral_summary', 'source_urls', 'stortinget_issue_id',
    'opens_at', 'closes_at', 'created_at', 'updated_at', 'expired_at', 'restored_at'
  ];
  excluded name;
  reader name;
BEGIN
  EXECUTE format('GRANT SELECT (%s) ON TABLE public.polls TO anon, authenticated',
                 array_to_string(allowed, ', '));

  FOR excluded IN
    SELECT attname FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.polls'::regclass AND attnum > 0 AND NOT attisdropped
      AND attname <> ALL (allowed)
  LOOP
    EXECUTE format('REVOKE SELECT (%I) ON TABLE public.polls FROM PUBLIC, anon, authenticated',
                   excluded);

    -- MEMBER also covers NOINHERIT memberships. Never rewrite shared parent grants.
    FOREACH reader IN ARRAY ARRAY['anon', 'authenticated']::name[] LOOP
      IF has_column_privilege(reader, 'public.polls', excluded, 'SELECT')
         OR EXISTS (
           SELECT 1 FROM pg_roles r
           WHERE pg_has_role(reader, r.oid, 'MEMBER')
             AND has_column_privilege(r.oid, 'public.polls', excluded, 'SELECT')
         ) THEN
        RAISE EXCEPTION 'Unexpected polls access to % for % or a parent role', excluded, reader;
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

COMMIT;
