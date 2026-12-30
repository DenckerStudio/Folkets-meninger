-- Signup profile: account-linked personalization on users + anonymous attribution aggregates.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS personalization_topic_interests text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS personalization_political_knowledge smallint,
  ADD COLUMN IF NOT EXISTS personalization_usage_purposes text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS personalization_updated_at timestamptz;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_personalization_knowledge_range;

ALTER TABLE public.users
  ADD CONSTRAINT users_personalization_knowledge_range
  CHECK (
    personalization_political_knowledge IS NULL
    OR personalization_political_knowledge BETWEEN 1 AND 5
  );

COMMENT ON COLUMN public.users.personalization_topic_interests IS
  'User-selected topic interests for personalization (consent, account-linked).';
COMMENT ON COLUMN public.users.personalization_political_knowledge IS
  'Self-reported political knowledge 1–5 for in-app explanations (consent, account-linked).';
COMMENT ON COLUMN public.users.personalization_usage_purposes IS
  'What the user wants to use the product for (consent, account-linked).';
COMMENT ON COLUMN public.users.personalization_updated_at IS
  'Last update to account-linked personalization fields.';

CREATE TABLE IF NOT EXISTS public.signup_attribution_anonymous (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period_month date NOT NULL,
  referral_source text,
  referral_other text,
  fylke_code text,
  age_group text,
  CONSTRAINT signup_attribution_month_start CHECK (
    period_month = date_trunc('month', period_month::timestamp)::date
  )
);

COMMENT ON TABLE public.signup_attribution_anonymous IS
  'Anonymous signup attribution rows — no user_id, no IP, month bucket only. Insert-only via RPC.';

ALTER TABLE public.signup_attribution_anonymous ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.signup_attribution_anonymous FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_signup_attribution_anonymous(
  p_referral_source text,
  p_referral_other text,
  p_fylke_code text,
  p_age_group text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, auth
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
  v_source text;
  v_other text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  v_source := nullif(trim(coalesce(p_referral_source, '')), '');
  v_other := nullif(left(trim(coalesce(p_referral_other, '')), 200), '');

  IF v_source IS NOT NULL AND v_source NOT IN (
    'search', 'social', 'friends_family', 'news', 'newsletter', 'other'
  ) THEN
    v_source := NULL;
  END IF;

  IF v_source IS DISTINCT FROM 'other' THEN
    v_other := NULL;
  END IF;

  IF p_fylke_code IS NOT NULL AND char_length(trim(p_fylke_code)) > 0 THEN
    IF trim(p_fylke_code) !~ '^[0-9]{2}$' THEN
      p_fylke_code := NULL;
    END IF;
  ELSE
    p_fylke_code := NULL;
  END IF;

  IF p_age_group IS NOT NULL AND p_age_group NOT IN (
    '16-17', '18-24', '25-34', '35-44', '45-54', '55-66', '67+'
  ) THEN
    p_age_group := NULL;
  END IF;

  IF v_source IS NULL AND v_other IS NULL AND p_fylke_code IS NULL AND p_age_group IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.signup_attribution_anonymous (
    period_month,
    referral_source,
    referral_other,
    fylke_code,
    age_group
  ) VALUES (
    v_month,
    v_source,
    v_other,
    p_fylke_code,
    p_age_group
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_signup_attribution_anonymous(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_signup_attribution_anonymous(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_signup_attribution_anonymous(text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_get_signup_attribution_aggregates(
  p_admin_user_id uuid,
  p_min_group_size integer DEFAULT 5
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_min integer;
BEGIN
  PERFORM public.require_admin_user_id(p_admin_user_id);

  v_min := coalesce(p_min_group_size, 5);
  IF v_min < 1 THEN
    v_min := 1;
  END IF;

  RETURN jsonb_build_object(
    'min_group_size', v_min,
    'referral_source', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', referral_source, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT referral_source, count(*)::bigint AS c
        FROM public.signup_attribution_anonymous
        WHERE referral_source IS NOT NULL
        GROUP BY referral_source
        HAVING count(*) >= v_min
      ) s
    ), '[]'::jsonb),
    'fylke_code', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', fylke_code, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT fylke_code, count(*)::bigint AS c
        FROM public.signup_attribution_anonymous
        WHERE fylke_code IS NOT NULL
        GROUP BY fylke_code
        HAVING count(*) >= v_min
      ) s
    ), '[]'::jsonb),
    'age_group', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', age_group, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT age_group, count(*)::bigint AS c
        FROM public.signup_attribution_anonymous
        WHERE age_group IS NOT NULL
        GROUP BY age_group
        HAVING count(*) >= v_min
      ) s
    ), '[]'::jsonb),
    'period_months', coalesce((
      SELECT jsonb_agg(period_month ORDER BY period_month DESC)
      FROM (
        SELECT DISTINCT period_month
        FROM public.signup_attribution_anonymous
        ORDER BY period_month DESC
        LIMIT 24
      ) m
    ), '[]'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_signup_attribution_aggregates(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_signup_attribution_aggregates(uuid, integer) TO service_role;