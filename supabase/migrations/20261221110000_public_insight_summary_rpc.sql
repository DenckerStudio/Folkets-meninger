-- Public insight aggregates for /dashboard/innsikt (no PII, k-anonymity floors).

CREATE OR REPLACE FUNCTION public.get_public_insight_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_min_cell constant int := 5;
  v_weeks constant int := 12;
  v_week_start timestamptz;
  v_week_end timestamptz;
  v_stances bigint;
  v_poll_votes bigint;
  v_weekly jsonb := '[]'::jsonb;
  v_split jsonb := '[]'::jsonb;
  v_consensus jsonb := '[]'::jsonb;
  v_top_category jsonb := '[]'::jsonb;
  v_recent_stance_issues jsonb := '[]'::jsonb;
  v_recent_poll_ids jsonb := '[]'::jsonb;
  v_open_polls bigint;
  v_active_topics bigint;
  v_stance_engaged_total bigint;
  v_poll_votes_total bigint;
  v_alignment_issue_ids text[] := ARRAY[]::text[];
  i int;
BEGIN
  SELECT count(*)::bigint INTO v_poll_votes_total FROM public.poll_votes v
  JOIN public.polls p ON p.id = v.poll_id
  WHERE public.poll_allows_public_aggregate(v.poll_id);

  SELECT count(*)::bigint INTO v_stance_engaged_total
  FROM public.issue_stances
  WHERE stance IN ('enig', 'uenig');

  SELECT count(*)::bigint INTO v_open_polls
  FROM public.polls p
  WHERE p.track = 'stortinget'
    AND p.status = 'open'
    AND (p.opens_at IS NULL OR p.opens_at <= v_now)
    AND (p.closes_at IS NULL OR p.closes_at > v_now);

  SELECT count(*)::bigint INTO v_active_topics
  FROM public.research_topics
  WHERE status = 'done' AND publishable IS TRUE;

  v_week_end :=
    (date_trunc('week', v_now AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'Europe/Oslo')
    + interval '1 week';
  v_week_start := v_week_end - (v_weeks::text || ' weeks')::interval;

  FOR i IN 0..(v_weeks - 1) LOOP
    DECLARE
      v_bucket_start timestamptz := v_week_start + (i::text || ' weeks')::interval;
      v_bucket_end timestamptz := v_bucket_start + interval '1 week';
      v_week_key text := to_char(v_bucket_start AT TIME ZONE 'Europe/Oslo', 'IYYY-"W"IW');
      v_stance_cell bigint;
      v_poll_cell bigint;
      v_stance_out jsonb;
      v_poll_out jsonb;
    BEGIN
      SELECT count(*)::bigint INTO v_stance_cell
      FROM public.issue_stances s
      WHERE s.created_at >= v_bucket_start
        AND s.created_at < v_bucket_end
        AND s.stance IN ('enig', 'uenig');

      SELECT count(*)::bigint INTO v_poll_cell
      FROM public.poll_votes v
      WHERE v.created_at >= v_bucket_start
        AND v.created_at < v_bucket_end
        AND public.poll_allows_public_aggregate(v.poll_id);

      v_stance_out := CASE WHEN v_stance_cell >= v_min_cell THEN to_jsonb(v_stance_cell) ELSE 'null'::jsonb END;
      v_poll_out := CASE WHEN v_poll_cell >= v_min_cell THEN to_jsonb(v_poll_cell) ELSE 'null'::jsonb END;

      v_weekly := v_weekly || jsonb_build_array(
        jsonb_build_object(
          'week_key', v_week_key,
          'week_start', to_char(v_bucket_start AT TIME ZONE 'Europe/Oslo', 'YYYY-MM-DD'),
          'stances', v_stance_out,
          'poll_votes', v_poll_out
        )
      );
    END;
  END LOOP;

  SELECT coalesce(jsonb_agg(row_data ORDER BY split_score ASC), '[]'::jsonb)
  INTO v_split
  FROM (
    SELECT jsonb_build_object(
      'issue_id', agg.issue_id,
      'title', coalesce(i.title, 'Sak ' || agg.issue_id),
      'enig', agg.enig_count,
      'uenig', agg.uenig_count,
      'engaged', agg.engaged_count,
      'split_score', agg.split_score
    ) AS row_data,
    agg.split_score
    FROM (
      SELECT
        stortinget_issue_id AS issue_id,
        count(*) FILTER (WHERE stance = 'enig') AS enig_count,
        count(*) FILTER (WHERE stance = 'uenig') AS uenig_count,
        count(*) FILTER (WHERE stance IN ('enig', 'uenig')) AS engaged_count,
        abs(
          count(*) FILTER (WHERE stance = 'enig')::numeric
          - count(*) FILTER (WHERE stance = 'uenig')::numeric
        ) / greatest(count(*) FILTER (WHERE stance IN ('enig', 'uenig')), 1)::numeric AS split_score
      FROM public.issue_stances
      GROUP BY stortinget_issue_id
      HAVING count(*) FILTER (WHERE stance IN ('enig', 'uenig')) >= v_min_cell
    ) agg
    JOIN public.stortinget_issues i ON i.id = agg.issue_id
    WHERE i.sak_kind IS NOT NULL
    ORDER BY agg.split_score ASC, agg.engaged_count DESC
    LIMIT 8
  ) sub;

  SELECT coalesce(jsonb_agg(row_data ORDER BY dominance DESC), '[]'::jsonb)
  INTO v_consensus
  FROM (
    SELECT jsonb_build_object(
      'issue_id', agg.issue_id,
      'title', coalesce(i.title, 'Sak ' || agg.issue_id),
      'enig', agg.enig_count,
      'uenig', agg.uenig_count,
      'engaged', agg.engaged_count,
      'dominance_percent', round(agg.dominance * 100)::int,
      'leading', CASE WHEN agg.enig_count >= agg.uenig_count THEN 'enig' ELSE 'uenig' END
    ) AS row_data,
    agg.dominance
    FROM (
      SELECT
        stortinget_issue_id AS issue_id,
        count(*) FILTER (WHERE stance = 'enig') AS enig_count,
        count(*) FILTER (WHERE stance = 'uenig') AS uenig_count,
        count(*) FILTER (WHERE stance IN ('enig', 'uenig')) AS engaged_count,
        greatest(
          count(*) FILTER (WHERE stance = 'enig'),
          count(*) FILTER (WHERE stance = 'uenig')
        )::numeric
        / greatest(count(*) FILTER (WHERE stance IN ('enig', 'uenig')), 1)::numeric AS dominance
      FROM public.issue_stances
      GROUP BY stortinget_issue_id
      HAVING count(*) FILTER (WHERE stance IN ('enig', 'uenig')) >= v_min_cell
    ) agg
    JOIN public.stortinget_issues i ON i.id = agg.issue_id
    WHERE i.sak_kind IS NOT NULL
    ORDER BY agg.dominance DESC, agg.engaged_count DESC
    LIMIT 8
  ) sub;

  SELECT coalesce(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_top_category
  FROM (
    SELECT DISTINCT ON (coalesce(nullif(trim(i.category), ''), 'Annet'))
      jsonb_build_object(
        'category', coalesce(nullif(trim(i.category), ''), 'Annet'),
        'issue_id', pick.issue_id,
        'title', coalesce(i.title, 'Sak ' || pick.issue_id),
        'engaged', pick.engaged_count
      ) AS row_data
    FROM (
      SELECT
        stortinget_issue_id AS issue_id,
        count(*) FILTER (WHERE stance IN ('enig', 'uenig')) AS engaged_count
      FROM public.issue_stances
      GROUP BY stortinget_issue_id
      HAVING count(*) FILTER (WHERE stance IN ('enig', 'uenig')) >= v_min_cell
    ) pick
    JOIN public.stortinget_issues i ON i.id = pick.issue_id
    WHERE i.sak_kind IS NOT NULL
    ORDER BY
      coalesce(nullif(trim(i.category), ''), 'Annet'),
      pick.engaged_count DESC
  ) sub;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'issue_id', agg.issue_id,
    'title', coalesce(i.title, 'Sak ' || agg.issue_id),
    'enig', agg.enig_count,
    'uenig', agg.uenig_count,
    'engaged', agg.engaged_count
  )), '[]'::jsonb)
  INTO v_recent_stance_issues
  FROM (
    SELECT
      s.stortinget_issue_id AS issue_id,
      count(*) FILTER (WHERE s.stance = 'enig') AS enig_count,
      count(*) FILTER (WHERE s.stance = 'uenig') AS uenig_count,
      count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) AS engaged_count
    FROM public.issue_stances s
    WHERE s.created_at >= v_now - interval '7 days'
    GROUP BY s.stortinget_issue_id
    HAVING count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) >= v_min_cell
    ORDER BY count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) DESC
    LIMIT 6
  ) agg
  JOIN public.stortinget_issues i ON i.id = agg.issue_id;

  SELECT coalesce(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_recent_poll_ids
  FROM (
    SELECT jsonb_build_object(
      'poll_id', p.id,
      'title', p.title,
      'issue_id', p.stortinget_issue_id
    ) AS row_data
    FROM public.polls p
    WHERE p.track = 'stortinget'
      AND p.status = 'open'
      AND (p.opens_at IS NULL OR p.opens_at <= v_now)
      AND (p.closes_at IS NULL OR p.closes_at > v_now)
      AND public.poll_allows_public_aggregate(p.id)
    ORDER BY p.created_at DESC
    LIMIT 6
  ) poll_rows;

  SELECT array_agg(agg.issue_id ORDER BY agg.engaged_count DESC)
  INTO v_alignment_issue_ids
  FROM (
    SELECT
      s.stortinget_issue_id AS issue_id,
      count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) AS engaged_count
    FROM public.issue_stances s
    JOIN public.stortinget_issues i ON i.id = s.stortinget_issue_id
    WHERE i.ferdigbehandlet IS TRUE
      AND i.sak_kind IS NOT NULL
    GROUP BY s.stortinget_issue_id
    HAVING count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) >= v_min_cell
    ORDER BY count(*) FILTER (WHERE s.stance IN ('enig', 'uenig')) DESC
    LIMIT 6
  ) agg;

  RETURN jsonb_build_object(
    'generated_at', v_now,
    'key_counts', jsonb_build_object(
      'stance_engaged_total', v_stance_engaged_total,
      'poll_votes_total', v_poll_votes_total,
      'open_polls', v_open_polls,
      'active_topics', v_active_topics
    ),
    'weekly_activity', v_weekly,
    'most_split_issues', v_split,
    'most_consensus_issues', v_consensus,
    'top_issue_per_category', v_top_category,
    'folk_mener_now', jsonb_build_object(
      'stance_issues', v_recent_stance_issues,
      'open_polls', v_recent_poll_ids
    ),
    'alignment_issue_ids', to_jsonb(coalesce(v_alignment_issue_ids, ARRAY[]::text[]))
  );
END;
$function$;

COMMENT ON FUNCTION public.get_public_insight_summary() IS
  'Aggregated public insight for /dashboard/innsikt. No PII; per-cell counts below 5 are null.';

REVOKE ALL ON FUNCTION public.get_public_insight_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_insight_summary() TO anon, authenticated, service_role;