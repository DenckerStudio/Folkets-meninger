-- Manual release after client compatibility checks. Keep existing RLS and RPCs.
BEGIN;
SET LOCAL lock_timeout = '5s';

REVOKE SELECT ON TABLE public.polls FROM PUBLIC, anon, authenticated;
REVOKE SELECT (generation_metadata) ON TABLE public.polls FROM PUBLIC, anon, authenticated;

-- Mirrors POLL_LIST_SELECT in lib/polls/service.ts.
GRANT SELECT (
  id, track, status, title, neutral_summary, source_urls, stortinget_issue_id,
  opens_at, closes_at, created_at, updated_at, expired_at, restored_at
) ON TABLE public.polls TO anon, authenticated;
GRANT SELECT ON TABLE public.polls TO service_role;

-- PostgreSQL has no negative grant. Do not silently alter unrelated parent roles.
DO $$
DECLARE
  reader name;
BEGIN
  FOREACH reader IN ARRAY ARRAY['anon', 'authenticated']::name[] LOOP
    IF has_column_privilege(reader, 'public.polls', 'generation_metadata', 'SELECT')
       OR EXISTS (
         SELECT 1 FROM pg_roles r
         WHERE pg_has_role(reader, r.oid, 'MEMBER')
           AND has_column_privilege(r.oid, 'public.polls', 'generation_metadata', 'SELECT')
       ) THEN
      RAISE EXCEPTION 'Unexpected polls access for % or a parent role. Review memberships and grants.', reader;
    END IF;
  END LOOP;
END;
$$;

COMMIT;
