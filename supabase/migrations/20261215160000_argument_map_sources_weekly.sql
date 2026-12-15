-- Kildelenker i argument-json (ingen kolonneendring) + ukessammendrag per sak (n8n → fm-web). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.research_issue_weekly_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id text NOT NULL,
  iso_week text NOT NULL,
  summary text NOT NULL,
  generated_at timestamptz NOT NULL,
  published boolean NOT NULL DEFAULT false,
  model text,
  run_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT research_issue_weekly_summaries_issue_iso_week_unique UNIQUE (issue_id, iso_week)
);

CREATE INDEX IF NOT EXISTS research_issue_weekly_summaries_issue_id_generated_desc_idx
  ON public.research_issue_weekly_summaries (issue_id, generated_at DESC);

REVOKE ALL ON TABLE public.research_issue_weekly_summaries FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.research_issue_weekly_summaries TO service_role;

ALTER TABLE public.research_issue_weekly_summaries ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.research_issue_weekly_summaries_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.research_issue_weekly_summaries_set_updated_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS research_issue_weekly_summaries_updated_at ON public.research_issue_weekly_summaries;
CREATE TRIGGER research_issue_weekly_summaries_updated_at
  BEFORE UPDATE ON public.research_issue_weekly_summaries
  FOR EACH ROW
  EXECUTE FUNCTION public.research_issue_weekly_summaries_set_updated_at();

CREATE OR REPLACE FUNCTION public.n8n_upsert_research_issue_weekly_summary(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_issue_id text;
  v_iso_week text;
  v_summary text;
  v_generated_at timestamptz;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
    RAISE EXCEPTION 'p må være et JSON-objekt';
  END IF;

  v_issue_id := nullif(btrim(p ->> 'issue_id'), '');
  IF v_issue_id IS NULL THEN
    RAISE EXCEPTION 'issue_id er påkrevd';
  END IF;

  v_iso_week := nullif(btrim(p ->> 'iso_week'), '');
  IF v_iso_week IS NULL OR v_iso_week !~ '^\d{4}-W\d{2}$' THEN
    RAISE EXCEPTION 'iso_week må være YYYY-Www';
  END IF;

  v_summary := nullif(btrim(p ->> 'summary'), '');
  IF v_summary IS NULL THEN
    RAISE EXCEPTION 'summary er påkrevd';
  END IF;

  BEGIN
    v_generated_at := (p ->> 'generated_at')::timestamptz;
  EXCEPTION
    WHEN others THEN
      RAISE EXCEPTION 'generated_at må være ISO-8601 tidspunkt';
  END;

  IF v_generated_at IS NULL THEN
    RAISE EXCEPTION 'generated_at er påkrevd';
  END IF;

  INSERT INTO public.research_issue_weekly_summaries (
    issue_id,
    iso_week,
    summary,
    generated_at,
    published,
    model,
    run_id
  )
  VALUES (
    v_issue_id,
    v_iso_week,
    v_summary,
    v_generated_at,
    false,
    nullif(btrim(p ->> 'model'), ''),
    nullif(btrim(p ->> 'run_id'), '')
  )
  ON CONFLICT (issue_id, iso_week) DO UPDATE SET
    summary = EXCLUDED.summary,
    generated_at = EXCLUDED.generated_at,
    published = false,
    model = EXCLUDED.model,
    run_id = EXCLUDED.run_id,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.n8n_upsert_research_issue_weekly_summary(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_upsert_research_issue_weekly_summary(jsonb) TO service_role;

COMMIT;