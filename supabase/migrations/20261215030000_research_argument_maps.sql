-- Ukentlige argumentkart per tema (n8n → fm-web). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.research_argument_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme text NOT NULL,
  issue_id text,
  week_start date NOT NULL,
  arguments_for jsonb NOT NULL DEFAULT '[]'::jsonb,
  arguments_against jsonb NOT NULL DEFAULT '[]'::jsonb,
  suggested_issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  suggested_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  run_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT research_argument_maps_theme_week_unique UNIQUE (theme, week_start)
);

CREATE INDEX IF NOT EXISTS research_argument_maps_week_start_desc_idx
  ON public.research_argument_maps (week_start DESC);

REVOKE ALL ON TABLE public.research_argument_maps FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.research_argument_maps TO service_role;

ALTER TABLE public.research_argument_maps ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.research_argument_maps_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.research_argument_maps_set_updated_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS research_argument_maps_updated_at ON public.research_argument_maps;
CREATE TRIGGER research_argument_maps_updated_at
  BEFORE UPDATE ON public.research_argument_maps
  FOR EACH ROW
  EXECUTE FUNCTION public.research_argument_maps_set_updated_at();

CREATE OR REPLACE FUNCTION public.n8n_upsert_research_argument_map(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_theme text;
  v_week_start date;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
    RAISE EXCEPTION 'p må være et JSON-objekt';
  END IF;

  v_theme := nullif(btrim(p ->> 'theme'), '');
  IF v_theme IS NULL THEN
    RAISE EXCEPTION 'theme er påkrevd';
  END IF;

  BEGIN
    v_week_start := (p ->> 'week_start')::date;
  EXCEPTION
    WHEN others THEN
      RAISE EXCEPTION 'week_start må være YYYY-MM-DD';
  END;

  IF v_week_start IS NULL THEN
    RAISE EXCEPTION 'week_start er påkrevd';
  END IF;

  INSERT INTO public.research_argument_maps (
    theme,
    issue_id,
    week_start,
    arguments_for,
    arguments_against,
    suggested_issues,
    suggested_questions,
    source_counts,
    model,
    run_id
  )
  VALUES (
    v_theme,
    nullif(btrim(p ->> 'issue_id'), ''),
    v_week_start,
    coalesce(p -> 'arguments_for', '[]'::jsonb),
    coalesce(p -> 'arguments_against', '[]'::jsonb),
    coalesce(p -> 'suggested_issues', '[]'::jsonb),
    coalesce(p -> 'suggested_questions', '[]'::jsonb),
    coalesce(p -> 'source_counts', '{}'::jsonb),
    nullif(btrim(p ->> 'model'), ''),
    nullif(btrim(p ->> 'run_id'), '')
  )
  ON CONFLICT (theme, week_start) DO UPDATE SET
    issue_id = EXCLUDED.issue_id,
    arguments_for = EXCLUDED.arguments_for,
    arguments_against = EXCLUDED.arguments_against,
    suggested_issues = EXCLUDED.suggested_issues,
    suggested_questions = EXCLUDED.suggested_questions,
    source_counts = EXCLUDED.source_counts,
    model = EXCLUDED.model,
    run_id = EXCLUDED.run_id,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.n8n_upsert_research_argument_map(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_upsert_research_argument_map(jsonb) TO service_role;

COMMIT;