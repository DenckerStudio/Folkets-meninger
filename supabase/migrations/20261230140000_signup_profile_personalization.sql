-- Signup profile: account-linked personalization on users + anonymous attribution aggregates.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS personalization_topic_interests text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS personalization_political_knowledge smallint,
  ADD COLUMN IF NOT EXISTS personalization_usage_purposes text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS personalization_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS signup_attribution_recorded boolean NOT NULL DEFAULT false;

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
COMMENT ON COLUMN public.users.signup_attribution_recorded IS
  'True after anonymous signup attribution counters were recorded once for this account (no answer payload stored).';

CREATE TABLE IF NOT EXISTS public.signup_attribution_monthly_counters (
  period_month date NOT NULL,
  dimension text NOT NULL,
  value text NOT NULL,
  count bigint NOT NULL DEFAULT 0,
  CONSTRAINT signup_attribution_counters_month_start CHECK (
    period_month = date_trunc('month', period_month::timestamp)::date
  ),
  CONSTRAINT signup_attribution_counters_dimension CHECK (
    dimension IN ('referral_source', 'fylke_code', 'age_group')
  ),
  CONSTRAINT signup_attribution_counters_count_nonneg CHECK (count >= 0),
  PRIMARY KEY (period_month, dimension, value)
);

COMMENT ON TABLE public.signup_attribution_monthly_counters IS
  'Anonymous signup attribution — monthly counters only, no per-row identity.';

ALTER TABLE public.signup_attribution_monthly_counters ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.signup_attribution_monthly_counters FROM PUBLIC, anon, authenticated;

DROP TABLE IF EXISTS public.signup_attribution_anonymous;

CREATE OR REPLACE FUNCTION public.record_signup_attribution_anonymous(
  p_referral_source text,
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
  v_recorded boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT signup_attribution_recorded INTO v_recorded
  FROM public.users
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF coalesce(v_recorded, false) THEN
    RETURN;
  END IF;

  v_source := nullif(trim(coalesce(p_referral_source, '')), '');

  IF v_source IS NOT NULL AND v_source NOT IN (
    'search', 'social', 'friends_family', 'news', 'newsletter', 'other'
  ) THEN
    v_source := NULL;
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

  IF v_source IS NULL AND p_fylke_code IS NULL AND p_age_group IS NULL THEN
    RETURN;
  END IF;

  IF v_source IS NOT NULL THEN
    INSERT INTO public.signup_attribution_monthly_counters (period_month, dimension, value, count)
    VALUES (v_month, 'referral_source', v_source, 1)
    ON CONFLICT (period_month, dimension, value)
    DO UPDATE SET count = signup_attribution_monthly_counters.count + 1;
  END IF;

  IF p_fylke_code IS NOT NULL THEN
    INSERT INTO public.signup_attribution_monthly_counters (period_month, dimension, value, count)
    VALUES (v_month, 'fylke_code', trim(p_fylke_code), 1)
    ON CONFLICT (period_month, dimension, value)
    DO UPDATE SET count = signup_attribution_monthly_counters.count + 1;
  END IF;

  IF p_age_group IS NOT NULL THEN
    INSERT INTO public.signup_attribution_monthly_counters (period_month, dimension, value, count)
    VALUES (v_month, 'age_group', p_age_group, 1)
    ON CONFLICT (period_month, dimension, value)
    DO UPDATE SET count = signup_attribution_monthly_counters.count + 1;
  END IF;

  UPDATE public.users
  SET signup_attribution_recorded = true
  WHERE id = v_uid;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_signup_attribution_anonymous(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_signup_attribution_anonymous(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_signup_attribution_anonymous(text, text, text) TO service_role;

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

  v_min := greatest(coalesce(p_min_group_size, 5), 5);

  RETURN jsonb_build_object(
    'min_group_size', v_min,
    'referral_source', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', value, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT value, sum(count)::bigint AS c
        FROM public.signup_attribution_monthly_counters
        WHERE dimension = 'referral_source'
        GROUP BY value
        HAVING sum(count) >= v_min
      ) s
    ), '[]'::jsonb),
    'fylke_code', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', value, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT value, sum(count)::bigint AS c
        FROM public.signup_attribution_monthly_counters
        WHERE dimension = 'fylke_code'
        GROUP BY value
        HAVING sum(count) >= v_min
      ) s
    ), '[]'::jsonb),
    'age_group', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', value, 'count', c) ORDER BY c DESC)
      FROM (
        SELECT value, sum(count)::bigint AS c
        FROM public.signup_attribution_monthly_counters
        WHERE dimension = 'age_group'
        GROUP BY value
        HAVING sum(count) >= v_min
      ) s
    ), '[]'::jsonb),
    'period_months', coalesce((
      SELECT jsonb_agg(period_month ORDER BY period_month DESC)
      FROM (
        SELECT DISTINCT period_month
        FROM public.signup_attribution_monthly_counters
        ORDER BY period_month DESC
        LIMIT 24
      ) m
    ), '[]'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_signup_attribution_aggregates(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_signup_attribution_aggregates(uuid, integer) TO service_role;