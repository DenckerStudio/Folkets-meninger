-- n8n (service_role): totalt antall rader i auth.users (registrerte konti).
-- Manuel apply: Coolify Expert (backup, dry-run, GO).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.n8n_registered_user_count()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT count(*) FROM auth.users
$$;

COMMENT ON FUNCTION public.n8n_registered_user_count() IS
  'n8n (service_role): COUNT(*) fra auth.users for pipeline-/driftsmetrikker.';

REVOKE ALL ON FUNCTION public.n8n_registered_user_count() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_registered_user_count() TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';