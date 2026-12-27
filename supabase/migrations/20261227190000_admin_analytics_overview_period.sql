-- Period-aware førsteparts trafikk og delingslenke-klikk for fm-admin statistikk (3A).
-- Manual apply (Chief of Staff). Eksisterende ett-parameter-kall forsvinner i PostgREST;

DROP FUNCTION IF EXISTS public.admin_get_analytics_overview(uuid);

CREATE OR REPLACE FUNCTION public.admin_get_analytics_overview(
  p_admin_user_id uuid,
  p_days int DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_days int;
  v_page_views bigint;
  v_unique_visitors bigint;
  v_poll_landings bigint;
  v_share_clicks bigint;
  v_top_paths jsonb;
  v_channels jsonb;
  v_blog_paths jsonb;
  v_top_app_errors jsonb;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  v_days := GREATEST(1, LEAST(COALESCE(p_days, 30), 90));

  SELECT count(*) INTO v_page_views
  FROM public.analytics_events
  WHERE occurred_at >= now() - make_interval(days => v_days)
    AND event_name = 'page_view';

  SELECT count(DISTINCT session_hash) INTO v_unique_visitors
  FROM public.analytics_events
  WHERE occurred_at >= now() - make_interval(days => v_days)
    AND event_name = 'page_view'
    AND session_hash IS NOT NULL;

  SELECT count(*) INTO v_poll_landings
  FROM public.analytics_events
  WHERE occurred_at >= now() - make_interval(days => v_days)
    AND event_name = 'poll_share_landing';

  SELECT count(*) INTO v_share_clicks
  FROM public.analytics_events
  WHERE occurred_at >= now() - make_interval(days => v_days)
    AND event_name = 'share_link_click';

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.views DESC), '[]'::jsonb)
  INTO v_top_paths
  FROM (
    SELECT path, count(*) AS views
    FROM public.analytics_events
    WHERE occurred_at >= now() - make_interval(days => v_days)
      AND event_name = 'page_view'
    GROUP BY path
    ORDER BY views DESC
    LIMIT 15
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.views DESC), '[]'::jsonb)
  INTO v_channels
  FROM (
    SELECT coalesce(metadata->>'bucket', 'direct') AS bucket, count(*) AS views
    FROM public.analytics_events
    WHERE occurred_at >= now() - make_interval(days => v_days)
      AND event_name = 'page_view'
    GROUP BY coalesce(metadata->>'bucket', 'direct')
    ORDER BY views DESC
    LIMIT 12
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.views DESC), '[]'::jsonb)
  INTO v_blog_paths
  FROM (
    SELECT path, count(*) AS views
    FROM public.analytics_events
    WHERE occurred_at >= now() - make_interval(days => v_days)
      AND event_name = 'page_view'
      AND path LIKE '/blogg%'
    GROUP BY path
    ORDER BY views DESC
    LIMIT 15
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.count DESC), '[]'::jsonb)
  INTO v_top_app_errors
  FROM (
    SELECT
      path,
      COALESCE((metadata->>'status')::int, 0) AS status,
      count(*) AS count
    FROM public.analytics_events
    WHERE occurred_at >= now() - make_interval(days => v_days)
      AND event_name = 'http_error'
    GROUP BY path, COALESCE((metadata->>'status')::int, 0)
    ORDER BY count(*) DESC
    LIMIT 15
  ) t;

  RETURN jsonb_build_object(
    'generatedAt', now(),
    'periodDays', v_days,
    'pageViews', v_page_views,
    'uniqueVisitors', v_unique_visitors,
    'pollLandings', v_poll_landings,
    'shareClicks', v_share_clicks,
    'topPaths', v_top_paths,
    'channels', v_channels,
    'blogPaths', v_blog_paths,
    'topAppErrors', v_top_app_errors
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_analytics_overview(uuid, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_analytics_overview(uuid, int) TO service_role;

DROP FUNCTION IF EXISTS public.admin_get_share_link_stats(uuid, int);

CREATE OR REPLACE FUNCTION public.admin_get_share_link_stats(
  p_admin_user_id uuid,
  p_limit int DEFAULT 50,
  p_days int DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_limit int;
  v_days int;
  v_rows jsonb;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  v_limit := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);

  IF p_days IS NULL THEN
    v_days := NULL;
  ELSE
    v_days := GREATEST(1, LEAST(p_days, 90));
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.clicks DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      sl.id,
      sl.code,
      sl.target_kind,
      sl.target_id,
      sl.label,
      sl.created_at,
      u.email AS creator_email,
      count(ae.id) AS clicks
    FROM public.share_links sl
    JOIN auth.users u ON u.id = sl.created_by
    LEFT JOIN public.analytics_events ae ON ae.share_link_id = sl.id
      AND ae.event_name = 'share_link_click'
      AND (
        v_days IS NULL
        OR ae.occurred_at >= now() - make_interval(days => v_days)
      )
    WHERE sl.revoked_at IS NULL
    GROUP BY sl.id, u.email
    ORDER BY clicks DESC
    LIMIT v_limit
  ) t;

  RETURN jsonb_build_object(
    'generatedAt', now(),
    'periodDays', v_days,
    'links', v_rows
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_share_link_stats(uuid, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_share_link_stats(uuid, int, int) TO service_role;

NOTIFY pgrst, 'reload schema';