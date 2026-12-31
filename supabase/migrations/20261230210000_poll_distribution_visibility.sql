BEGIN;

-- Internal predicate. Caller must also check publication and cell size.
CREATE OR REPLACE FUNCTION public.poll_distribution_visible(p_poll_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT coalesce(auth.role() = 'service_role', false)
    OR EXISTS (
      SELECT 1 FROM public.polls p
      WHERE p.id = p_poll_id AND p.track <> 'system'
        AND (p.status = 'closed' OR (p.status = 'open' AND (
          p.closes_at <= now() OR (
            (p.opens_at IS NULL OR p.opens_at <= now())
            AND auth.role() = 'authenticated'
            AND EXISTS (
              SELECT 1 FROM public.poll_vote_receipts r
              WHERE r.poll_id = p.id AND r.user_id = auth.uid()
            )
          )
        )))
    );
$$;

REVOKE ALL ON FUNCTION public.poll_distribution_visible(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.poll_distribution_visible(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.get_poll_totals(p_poll_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ja int;
  v_nei int;
  v_blank int;
BEGIN
  IF NOT public.poll_allows_public_aggregate(p_poll_id) THEN
    RETURN jsonb_build_object('ja', 0, 'nei', 0, 'blank', 0, 'total', 0);
  END IF;

  SELECT
    count(*) FILTER (WHERE choice = 'ja'),
    count(*) FILTER (WHERE choice = 'nei'),
    count(*) FILTER (WHERE choice = 'blank')
  INTO v_ja, v_nei, v_blank
  FROM public.poll_votes
  WHERE poll_id = p_poll_id;

  IF auth.role() IS DISTINCT FROM 'service_role' AND (
    v_ja + v_nei + v_blank < 5 OR NOT public.poll_distribution_visible(p_poll_id)
  ) THEN
    RETURN jsonb_build_object('ja', 0, 'nei', 0, 'blank', 0, 'total', v_ja + v_nei + v_blank);
  END IF;

  RETURN jsonb_build_object(
    'ja', coalesce(v_ja, 0),
    'nei', coalesce(v_nei, 0),
    'blank', coalesce(v_blank, 0),
    'total', coalesce(v_ja, 0) + coalesce(v_nei, 0) + coalesce(v_blank, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_poll_totals(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_poll_totals(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_poll_totals_by_fylke(
  p_poll_id uuid,
  p_min_votes int DEFAULT 5
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result jsonb := '[]'::jsonb;
  row record;
  v_visible boolean;
  v_min int := greatest(coalesce(p_min_votes, 5), 5);
BEGIN
  IF NOT public.poll_allows_public_aggregate(p_poll_id) THEN
    RETURN '[]'::jsonb;
  END IF;

  v_visible := public.poll_distribution_visible(p_poll_id);
  FOR row IN
    SELECT
      c.code,
      c.name,
      c.sort_order,
      count(*) FILTER (WHERE v.choice = 'ja') AS ja_count,
      count(*) FILTER (WHERE v.choice = 'nei') AS nei_count,
      count(*) FILTER (WHERE v.choice = 'blank') AS blank_count,
      count(v.id) AS total_count
    FROM public.norway_counties c
    LEFT JOIN public.poll_votes v
      ON v.fylke_code = c.code AND v.poll_id = p_poll_id
    GROUP BY c.code, c.name, c.sort_order
    ORDER BY c.sort_order
  LOOP
    IF v_visible AND row.total_count >= v_min THEN
      result := result || jsonb_build_array(
        jsonb_build_object(
          'code', row.code,
          'name', row.name,
          'ja', row.ja_count,
          'nei', row.nei_count,
          'blank', row.blank_count,
          'total', row.total_count,
          'sufficientData', true
        )
      );
    ELSE
      result := result || jsonb_build_array(
        jsonb_build_object(
          'code', row.code,
          'name', row.name,
          'ja', null,
          'nei', null,
          'blank', null,
          'total', row.total_count,
          'sufficientData', false
        )
      );
    END IF;
  END LOOP;

  RETURN result;
END;
$$;

COMMENT ON FUNCTION public.get_poll_totals_by_fylke(uuid, int) IS
  'Per-fylke aggregates; counties below min votes return null choice counts (k-anonymity floor 5).';

REVOKE ALL ON FUNCTION public.get_poll_totals_by_fylke(uuid, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_poll_totals_by_fylke(uuid, int) TO anon, authenticated, service_role;

COMMIT;
