-- Ephemeral single-use keys for Cap.js challenge redemption and issued tokens (shared across app instances).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE UNLOGGED TABLE IF NOT EXISTS public.cap_single_use_store (
  store_key text NOT NULL PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

COMMENT ON TABLE public.cap_single_use_store IS
  'Short-lived Cap.js keys: challenge JWT signatures (replay guard) and issued redeem tokens (unlogged).';

REVOKE ALL ON TABLE public.cap_single_use_store FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cap_single_use_store TO service_role;

ALTER TABLE public.cap_single_use_store ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cap_store_single_use_key(
  p_key text,
  p_ttl_seconds integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_key IS NULL OR length(btrim(p_key)) = 0 THEN
    RAISE EXCEPTION 'Missing key';
  END IF;
  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid ttl';
  END IF;

  DELETE FROM public.cap_single_use_store WHERE expires_at <= v_now;

  INSERT INTO public.cap_single_use_store AS s (store_key, expires_at)
  VALUES (
    left(btrim(p_key), 512),
    v_now + make_interval(secs => p_ttl_seconds)
  )
  ON CONFLICT (store_key) DO UPDATE SET
    expires_at = EXCLUDED.expires_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cap_claim_single_use_key(
  p_key text,
  p_ttl_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_inserted text;
BEGIN
  IF p_key IS NULL OR length(btrim(p_key)) = 0 THEN
    RAISE EXCEPTION 'Missing key';
  END IF;
  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid ttl';
  END IF;

  DELETE FROM public.cap_single_use_store WHERE expires_at <= v_now;

  INSERT INTO public.cap_single_use_store (store_key, expires_at)
  VALUES (
    left(btrim(p_key), 512),
    v_now + make_interval(secs => p_ttl_seconds)
  )
  ON CONFLICT (store_key) DO NOTHING
  RETURNING store_key INTO v_inserted;

  RETURN v_inserted IS NOT NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cap_consume_single_use_key(p_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_deleted text;
BEGIN
  IF p_key IS NULL OR length(btrim(p_key)) = 0 THEN
    RAISE EXCEPTION 'Missing key';
  END IF;

  DELETE FROM public.cap_single_use_store
  WHERE store_key = left(btrim(p_key), 512)
    AND expires_at > v_now
  RETURNING store_key INTO v_deleted;

  RETURN v_deleted IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.cap_store_single_use_key(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cap_claim_single_use_key(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cap_consume_single_use_key(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cap_store_single_use_key(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.cap_claim_single_use_key(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.cap_consume_single_use_key(text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;