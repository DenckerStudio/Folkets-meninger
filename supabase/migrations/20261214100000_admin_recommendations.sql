-- Daglige admin-anbefalinger fra n8n (Umami-tall). Kun service_role.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.admin_recommendation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_date date NOT NULL,
  generated_at timestamptz NOT NULL,
  stored_at timestamptz NOT NULL DEFAULT now(),
  period_days int NOT NULL,
  model text NOT NULL,
  payload jsonb NOT NULL,
  source_summary text NULL,
  CONSTRAINT admin_recommendation_runs_run_date_key UNIQUE (run_date)
);

CREATE INDEX IF NOT EXISTS admin_recommendation_runs_stored_at_idx
  ON public.admin_recommendation_runs (stored_at DESC);

ALTER TABLE public.admin_recommendation_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_recommendation_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_recommendation_runs TO service_role;

CREATE OR REPLACE FUNCTION public.n8n_store_admin_recommendations(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_schema_version int;
  v_generated_at timestamptz;
  v_run_date date;
  v_period_days int;
  v_model text;
  v_source_summary text;
  v_items jsonb;
  v_item jsonb;
  v_items_len int;
  v_i int;
  v_kind text;
  v_title text;
  v_reason text;
  v_priority int;
  v_metrics jsonb;
  v_links jsonb;
  v_link jsonb;
  v_links_len int;
  v_j int;
  v_path text;
  v_label text;
  v_ref jsonb;
  v_ref_type text;
  v_metric_key text;
  v_metric_val jsonb;
  v_allowed_metrics text[] := ARRAY[
    'pageviews', 'visitors', 'change_pct', 'previous_pageviews',
    'pageviews_30d', 'visitors_30d'
  ];
  v_row_id uuid;
  v_stored_at timestamptz;
BEGIN
  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'admin_recommendations invalid_payload: må være JSON-objekt'
      USING ERRCODE = '22023';
  END IF;

  v_schema_version := (p_payload ->> 'schema_version')::int;
  IF v_schema_version IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'admin_recommendations invalid_schema_version: forventet 1, fikk %', v_schema_version
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_generated_at := (p_payload ->> 'generated_at')::timestamptz;
  EXCEPTION
    WHEN others THEN
      RAISE EXCEPTION 'admin_recommendations invalid_generated_at'
        USING ERRCODE = '22023';
  END;
  IF v_generated_at IS NULL THEN
    RAISE EXCEPTION 'admin_recommendations invalid_generated_at'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_run_date := (p_payload ->> 'run_date')::date;
  EXCEPTION
    WHEN others THEN
      RAISE EXCEPTION 'admin_recommendations invalid_run_date'
        USING ERRCODE = '22023';
  END;
  IF v_run_date IS NULL THEN
    RAISE EXCEPTION 'admin_recommendations invalid_run_date'
      USING ERRCODE = '22023';
  END IF;

  v_period_days := (p_payload ->> 'period_days')::int;
  IF v_period_days IS NULL OR v_period_days < 1 OR v_period_days > 90 THEN
    RAISE EXCEPTION 'admin_recommendations invalid_period_days: må være 1–90'
      USING ERRCODE = '22023';
  END IF;

  v_model := btrim(p_payload ->> 'model');
  IF v_model IS NULL OR v_model = '' OR char_length(v_model) > 100 THEN
    RAISE EXCEPTION 'admin_recommendations invalid_model'
      USING ERRCODE = '22023';
  END IF;

  IF (p_payload ? 'source_summary')
    AND jsonb_typeof(p_payload -> 'source_summary') <> 'null' THEN
    v_source_summary := nullif(btrim(p_payload ->> 'source_summary'), '');
    IF v_source_summary IS NOT NULL AND char_length(v_source_summary) > 2000 THEN
      RAISE EXCEPTION 'admin_recommendations invalid_source_summary: maks 2000 tegn'
        USING ERRCODE = '22023';
    END IF;
  ELSE
    v_source_summary := NULL;
  END IF;

  v_items := p_payload -> 'items';
  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' THEN
    RAISE EXCEPTION 'admin_recommendations invalid_items: må være array'
      USING ERRCODE = '22023';
  END IF;

  v_items_len := jsonb_array_length(v_items);
  IF v_items_len < 1 OR v_items_len > 15 THEN
    RAISE EXCEPTION 'admin_recommendations invalid_items_length: må være 1–15'
      USING ERRCODE = '22023';
  END IF;

  FOR v_i IN 0 .. (v_items_len - 1) LOOP
    v_item := v_items -> v_i;
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'admin_recommendations invalid_item at index %', v_i
        USING ERRCODE = '22023';
    END IF;

    v_kind := nullif(btrim(v_item ->> 'kind'), '');
    IF v_kind IS NULL
      OR v_kind NOT IN ('blog_topic', 'issue', 'politician', 'trend') THEN
      RAISE EXCEPTION 'admin_recommendations invalid_kind at index %: %', v_i, v_kind
        USING ERRCODE = '22023';
    END IF;

    v_title := btrim(v_item ->> 'title');
    IF v_title IS NULL OR char_length(v_title) < 1 OR char_length(v_title) > 120 THEN
      RAISE EXCEPTION 'admin_recommendations invalid_title at index %', v_i
        USING ERRCODE = '22023';
    END IF;

    v_reason := btrim(v_item ->> 'reason');
    IF v_reason IS NULL OR char_length(v_reason) < 1 OR char_length(v_reason) > 600 THEN
      RAISE EXCEPTION 'admin_recommendations invalid_reason at index %', v_i
        USING ERRCODE = '22023';
    END IF;

    v_priority := (v_item ->> 'priority')::int;
    IF v_priority IS NULL OR v_priority NOT IN (1, 2, 3) THEN
      RAISE EXCEPTION 'admin_recommendations invalid_priority at index %', v_i
        USING ERRCODE = '22023';
    END IF;

    IF v_item ? 'metrics' THEN
      v_metrics := v_item -> 'metrics';
      IF jsonb_typeof(v_metrics) = 'null' OR v_metrics IS NULL THEN
        NULL;
      ELSIF jsonb_typeof(v_metrics) <> 'object' THEN
        RAISE EXCEPTION 'admin_recommendations invalid_metrics at index %', v_i
          USING ERRCODE = '22023';
      ELSE
        FOR v_metric_key, v_metric_val IN
          SELECT key, value FROM jsonb_each(v_metrics)
        LOOP
          IF NOT v_metric_key = ANY (v_allowed_metrics) THEN
            RAISE EXCEPTION 'admin_recommendations invalid_metrics_key at index %: %', v_i, v_metric_key
              USING ERRCODE = '22023';
          END IF;
          IF jsonb_typeof(v_metric_val) <> 'null'
            AND jsonb_typeof(v_metric_val) <> 'number' THEN
            RAISE EXCEPTION 'admin_recommendations invalid_metrics_value at index % key %', v_i, v_metric_key
              USING ERRCODE = '22023';
          END IF;
        END LOOP;
      END IF;
    END IF;

    v_links := COALESCE(v_item -> 'links', '[]'::jsonb);
    IF jsonb_typeof(v_links) <> 'array' THEN
      RAISE EXCEPTION 'admin_recommendations invalid_links at index %', v_i
        USING ERRCODE = '22023';
    END IF;
    v_links_len := jsonb_array_length(v_links);
    IF v_links_len > 5 THEN
      RAISE EXCEPTION 'admin_recommendations invalid_links_length at index %', v_i
        USING ERRCODE = '22023';
    END IF;

    FOR v_j IN 0 .. (v_links_len - 1) LOOP
      v_link := v_links -> v_j;
      IF jsonb_typeof(v_link) <> 'object' THEN
        RAISE EXCEPTION 'admin_recommendations invalid_link at item % link %', v_i, v_j
          USING ERRCODE = '22023';
      END IF;
      v_label := nullif(btrim(v_link ->> 'label'), '');
      IF v_label IS NULL OR char_length(v_label) > 60 THEN
        RAISE EXCEPTION 'admin_recommendations invalid_link_label at item % link %', v_i, v_j
          USING ERRCODE = '22023';
      END IF;
      v_path := nullif(btrim(v_link ->> 'path'), '');
      IF v_path IS NULL
        OR left(v_path, 1) <> '/'
        OR left(v_path, 2) = '//'
        OR position('://' in v_path) > 0
        OR char_length(v_path) > 300 THEN
        RAISE EXCEPTION 'admin_recommendations invalid_link_path at item % link %', v_i, v_j
          USING ERRCODE = '22023';
      END IF;
    END LOOP;

    IF v_item ? 'ref' THEN
      v_ref := v_item -> 'ref';
      IF jsonb_typeof(v_ref) = 'null' OR v_ref IS NULL THEN
        NULL;
      ELSIF jsonb_typeof(v_ref) <> 'object' THEN
        RAISE EXCEPTION 'admin_recommendations invalid_ref at index %', v_i
          USING ERRCODE = '22023';
      ELSE
        IF v_ref ? 'type' AND jsonb_typeof(v_ref -> 'type') <> 'null' THEN
          v_ref_type := nullif(btrim(v_ref ->> 'type'), '');
          IF v_ref_type IS NOT NULL
            AND v_ref_type NOT IN ('issue', 'politician', 'blog_post') THEN
            RAISE EXCEPTION 'admin_recommendations invalid_ref_type at index %', v_i
              USING ERRCODE = '22023';
          END IF;
        END IF;
        IF v_ref ? 'id'
          AND jsonb_typeof(v_ref -> 'id') <> 'null'
          AND jsonb_typeof(v_ref -> 'id') <> 'string' THEN
          RAISE EXCEPTION 'admin_recommendations invalid_ref_id at index %', v_i
            USING ERRCODE = '22023';
        END IF;
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.admin_recommendation_runs (
    run_date,
    generated_at,
    period_days,
    model,
    payload,
    source_summary
  )
  VALUES (
    v_run_date,
    v_generated_at,
    v_period_days,
    v_model,
    p_payload,
    v_source_summary
  )
  ON CONFLICT (run_date) DO UPDATE SET
    generated_at = EXCLUDED.generated_at,
    stored_at = now(),
    period_days = EXCLUDED.period_days,
    model = EXCLUDED.model,
    payload = EXCLUDED.payload,
    source_summary = EXCLUDED.source_summary
  RETURNING id, stored_at INTO v_row_id, v_stored_at;

  RETURN jsonb_build_object(
    'id', v_row_id,
    'stored_at', v_stored_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_store_admin_recommendations(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_store_admin_recommendations(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_get_latest_recommendations(p_admin_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_row public.admin_recommendation_runs%ROWTYPE;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);

  SELECT *
  INTO v_row
  FROM public.admin_recommendation_runs
  ORDER BY run_date DESC, stored_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'run_date', v_row.run_date,
    'generated_at', v_row.generated_at,
    'stored_at', v_row.stored_at,
    'period_days', v_row.period_days,
    'model', v_row.model,
    'source_summary', v_row.source_summary,
    'items', COALESCE(v_row.payload -> 'items', '[]'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_latest_recommendations(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_latest_recommendations(uuid) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';