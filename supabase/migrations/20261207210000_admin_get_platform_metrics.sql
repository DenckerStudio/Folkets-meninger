-- Admin platform metrics: users (auth.users) + activity counts with period trend and series.

CREATE OR REPLACE FUNCTION public.admin_get_platform_metrics(
  p_admin_user_id uuid,
  p_period_days integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_now timestamptz := clock_timestamp();
  v_period integer;
  v_current_from timestamptz;
  v_current_to timestamptz;
  v_previous_from timestamptz;
  v_previous_to timestamptz;
  v_end_exclusive timestamptz;
  v_start timestamptz;
  v_cursor timestamptz;
  v_next timestamptz;
  v_bucket_end timestamptz;
  v_key text;
  v_series jsonb := '[]'::jsonb;
  v_users_total bigint;
  v_users_current bigint;
  v_users_previous bigint;
  v_votes_total bigint;
  v_votes_current bigint;
  v_votes_previous bigint;
  v_stances_total bigint;
  v_stances_current bigint;
  v_stances_previous bigint;
  v_issues_total bigint;
  v_issues_current bigint;
  v_issues_previous bigint;
  v_bucket_users bigint;
  v_bucket_votes bigint;
  v_bucket_stances bigint;
  v_bucket_issues bigint;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);

  IF p_period_days NOT IN (7, 30, 90) THEN
    RAISE EXCEPTION 'Invalid period days: %', p_period_days USING ERRCODE = '22023';
  END IF;
  v_period := p_period_days;

  v_current_to := v_now;
  v_current_from := v_now - (v_period::text || ' days')::interval;
  v_previous_to := v_current_from;
  v_previous_from := v_previous_to - (v_period::text || ' days')::interval;

  v_end_exclusive :=
    ((date_trunc('day', v_now AT TIME ZONE 'UTC') + interval '1 day') AT TIME ZONE 'UTC');
  v_start := v_end_exclusive - (v_period::text || ' days')::interval;

  SELECT count(*) INTO v_users_total FROM auth.users;
  SELECT count(*) INTO v_users_current
  FROM auth.users
  WHERE created_at >= v_current_from AND created_at < v_current_to;
  SELECT count(*) INTO v_users_previous
  FROM auth.users
  WHERE created_at >= v_previous_from AND created_at < v_previous_to;

  SELECT count(*) INTO v_votes_total FROM public.poll_votes;
  SELECT count(*) INTO v_votes_current
  FROM public.poll_votes
  WHERE created_at >= v_current_from AND created_at < v_current_to;
  SELECT count(*) INTO v_votes_previous
  FROM public.poll_votes
  WHERE created_at >= v_previous_from AND created_at < v_previous_to;

  SELECT count(*) INTO v_stances_total FROM public.issue_stances;
  SELECT count(*) INTO v_stances_current
  FROM public.issue_stances
  WHERE created_at >= v_current_from AND created_at < v_current_to;
  SELECT count(*) INTO v_stances_previous
  FROM public.issue_stances
  WHERE created_at >= v_previous_from AND created_at < v_previous_to;

  SELECT count(*) INTO v_issues_total FROM public.stortinget_issues;
  SELECT count(*) INTO v_issues_current
  FROM public.stortinget_issues
  WHERE last_synced_at >= v_current_from AND last_synced_at < v_current_to;
  SELECT count(*) INTO v_issues_previous
  FROM public.stortinget_issues
  WHERE last_synced_at >= v_previous_from AND last_synced_at < v_previous_to;

  v_cursor := v_start;
  WHILE v_cursor < v_end_exclusive LOOP
    IF v_period = 90 THEN
      v_next := v_cursor + interval '7 days';
      v_bucket_end := LEAST(v_next, v_end_exclusive);
      v_key := to_char(v_cursor AT TIME ZONE 'UTC', 'YYYY-MM-DD') || '_w';
    ELSE
      v_next := v_cursor + interval '1 day';
      v_bucket_end := v_next;
      v_key := to_char(v_cursor AT TIME ZONE 'UTC', 'YYYY-MM-DD');
    END IF;

    SELECT count(*) INTO v_bucket_users
    FROM auth.users
    WHERE created_at >= v_cursor AND created_at < v_bucket_end;

    SELECT count(*) INTO v_bucket_votes
    FROM public.poll_votes
    WHERE created_at >= v_cursor AND created_at < v_bucket_end;

    SELECT count(*) INTO v_bucket_stances
    FROM public.issue_stances
    WHERE created_at >= v_cursor AND created_at < v_bucket_end;

    SELECT count(*) INTO v_bucket_issues
    FROM public.stortinget_issues
    WHERE last_synced_at >= v_cursor AND last_synced_at < v_bucket_end;

    v_series := v_series || jsonb_build_array(
      jsonb_build_object(
        'key', v_key,
        'users', v_bucket_users,
        'votes', v_bucket_votes,
        'stances', v_bucket_stances,
        'issues', v_bucket_issues
      )
    );

    v_cursor := CASE WHEN v_period = 90 THEN v_next ELSE v_bucket_end END;
  END LOOP;

  RETURN jsonb_build_object(
    'generatedAt', v_now,
    'periodDays', v_period,
    'metrics', jsonb_build_object(
      'users', jsonb_build_object(
        'total', v_users_total,
        'current', v_users_current,
        'previous', v_users_previous
      ),
      'votes', jsonb_build_object(
        'total', v_votes_total,
        'current', v_votes_current,
        'previous', v_votes_previous
      ),
      'stances', jsonb_build_object(
        'total', v_stances_total,
        'current', v_stances_current,
        'previous', v_stances_previous
      ),
      'issues', jsonb_build_object(
        'total', v_issues_total,
        'current', v_issues_current,
        'previous', v_issues_previous
      )
    ),
    'series', v_series
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_platform_metrics(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_platform_metrics(uuid, integer) TO service_role;

NOTIFY pgrst, 'reload schema';