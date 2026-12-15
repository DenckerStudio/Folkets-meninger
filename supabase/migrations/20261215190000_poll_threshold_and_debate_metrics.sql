-- Avstemningsterskel (utkast + varsel) + analyzed_comment_count på debattoppsummeringer.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.debate_summary_packages
  ADD COLUMN IF NOT EXISTS analyzed_comment_count integer;

ALTER TABLE public.debate_summary_packages
  DROP CONSTRAINT IF EXISTS debate_summary_packages_analyzed_comment_count_check;

ALTER TABLE public.debate_summary_packages
  ADD CONSTRAINT debate_summary_packages_analyzed_comment_count_check
  CHECK (analyzed_comment_count IS NULL OR analyzed_comment_count >= 0);

-- ---------------------------------------------------------------------------
-- poll_threshold_candidates + poll_threshold_alerts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.poll_threshold_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_topic_id uuid NOT NULL REFERENCES public.research_topics (id) ON DELETE CASCADE,
  title_snapshot text,
  stortinget_issue_id text,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  weighted_score numeric NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT false,
  eligible boolean NOT NULL DEFAULT false,
  poll_draft_id uuid REFERENCES public.polls (id) ON DELETE SET NULL,
  alerted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT poll_threshold_candidates_topic_unique UNIQUE (research_topic_id)
);

CREATE INDEX IF NOT EXISTS poll_threshold_candidates_visible_score_idx
  ON public.poll_threshold_candidates (visible DESC, weighted_score DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.poll_threshold_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_topic_id uuid NOT NULL REFERENCES public.research_topics (id) ON DELETE CASCADE,
  candidate_id uuid REFERENCES public.poll_threshold_candidates (id) ON DELETE SET NULL,
  poll_draft_id uuid NOT NULL REFERENCES public.polls (id) ON DELETE CASCADE,
  week_start date NOT NULL,
  alerted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS poll_threshold_alerts_week_idx
  ON public.poll_threshold_alerts (week_start, alerted_at DESC);

ALTER TABLE public.poll_threshold_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_threshold_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS poll_threshold_candidates_admin_select ON public.poll_threshold_candidates;
CREATE POLICY poll_threshold_candidates_admin_select ON public.poll_threshold_candidates
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS poll_threshold_alerts_admin_select ON public.poll_threshold_alerts;
CREATE POLICY poll_threshold_alerts_admin_select ON public.poll_threshold_alerts
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.poll_threshold_candidates FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.poll_threshold_candidates TO service_role;
GRANT SELECT ON TABLE public.poll_threshold_candidates TO authenticated;

REVOKE ALL ON TABLE public.poll_threshold_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.poll_threshold_alerts TO service_role;
GRANT SELECT ON TABLE public.poll_threshold_alerts TO authenticated;

-- ---------------------------------------------------------------------------
-- n8n_upsert_debate_summary_package (+ analyzed_comment_count)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.n8n_upsert_debate_summary_package(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_topic_id uuid;
  v_signal_id uuid;
  v_period_start date;
  v_period_end date;
  v_standpoints jsonb;
  v_model text;
  v_run_id text;
  v_analyzed integer;
  v_package_id uuid;
  v_blog_id uuid;
  v_opinion_id uuid;
  v_sak_id uuid;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
  END IF;

  v_topic_id := nullif(btrim(p ->> 'research_topic_id'), '')::uuid;
  v_signal_id := nullif(btrim(p ->> 'reddit_signal_id'), '')::uuid;

  IF (v_topic_id IS NULL AND v_signal_id IS NULL) OR (v_topic_id IS NOT NULL AND v_signal_id IS NOT NULL) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'exactly_one_source_required');
  END IF;

  BEGIN
    v_period_start := (p ->> 'period_start')::date;
    v_period_end := (p ->> 'period_end')::date;
  EXCEPTION
    WHEN others THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_period');
  END;

  IF v_period_start IS NULL OR v_period_end IS NULL OR v_period_end < v_period_start THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_period');
  END IF;

  v_standpoints := coalesce(p -> 'standpoints', '[]'::jsonb);
  IF jsonb_typeof(v_standpoints) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_standpoints');
  END IF;

  v_model := nullif(btrim(p ->> 'model'), '');
  v_run_id := nullif(btrim(p ->> 'run_id'), '');

  IF p ? 'analyzed_comment_count' AND p ->> 'analyzed_comment_count' IS NOT NULL THEN
    BEGIN
      v_analyzed := (p ->> 'analyzed_comment_count')::integer;
    EXCEPTION
      WHEN others THEN
        RETURN jsonb_build_object('ok', false, 'error', 'invalid_analyzed_comment_count');
    END;
    IF v_analyzed < 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_analyzed_comment_count');
    END IF;
  ELSE
    v_analyzed := NULL;
  END IF;

  IF v_topic_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.research_topics WHERE id = v_topic_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'research_topic_not_found');
  END IF;

  IF v_signal_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.reddit_signals WHERE id = v_signal_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'reddit_signal_not_found');
  END IF;

  IF v_topic_id IS NOT NULL THEN
    INSERT INTO public.debate_summary_packages (
      research_topic_id,
      reddit_signal_id,
      period_start,
      period_end,
      standpoints,
      analyzed_comment_count,
      model,
      run_id
    )
    VALUES (
      v_topic_id,
      NULL,
      v_period_start,
      v_period_end,
      v_standpoints,
      v_analyzed,
      v_model,
      v_run_id
    )
    ON CONFLICT (research_topic_id, period_start, period_end)
      WHERE research_topic_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
      analyzed_comment_count = EXCLUDED.analyzed_comment_count,
      model = EXCLUDED.model,
      run_id = EXCLUDED.run_id,
      updated_at = now()
    RETURNING id INTO v_package_id;
  ELSE
    INSERT INTO public.debate_summary_packages (
      research_topic_id,
      reddit_signal_id,
      period_start,
      period_end,
      standpoints,
      analyzed_comment_count,
      model,
      run_id
    )
    VALUES (
      NULL,
      v_signal_id,
      v_period_start,
      v_period_end,
      v_standpoints,
      v_analyzed,
      v_model,
      v_run_id
    )
    ON CONFLICT (reddit_signal_id, period_start, period_end)
      WHERE reddit_signal_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
      analyzed_comment_count = EXCLUDED.analyzed_comment_count,
      model = EXCLUDED.model,
      run_id = EXCLUDED.run_id,
      updated_at = now()
    RETURNING id INTO v_package_id;
  END IF;

  INSERT INTO public.debate_summary_drafts (package_id, draft_kind)
  VALUES (v_package_id, 'blog')
  ON CONFLICT (package_id, draft_kind) DO NOTHING
  RETURNING id INTO v_blog_id;

  IF v_blog_id IS NULL THEN
    SELECT id INTO v_blog_id
    FROM public.debate_summary_drafts
    WHERE package_id = v_package_id AND draft_kind = 'blog';
  END IF;

  INSERT INTO public.debate_summary_drafts (package_id, draft_kind)
  VALUES (v_package_id, 'folkets_mening')
  ON CONFLICT (package_id, draft_kind) DO NOTHING
  RETURNING id INTO v_opinion_id;

  IF v_opinion_id IS NULL THEN
    SELECT id INTO v_opinion_id
    FROM public.debate_summary_drafts
    WHERE package_id = v_package_id AND draft_kind = 'folkets_mening';
  END IF;

  INSERT INTO public.debate_summary_drafts (package_id, draft_kind)
  VALUES (v_package_id, 'sak_kobling')
  ON CONFLICT (package_id, draft_kind) DO NOTHING
  RETURNING id INTO v_sak_id;

  IF v_sak_id IS NULL THEN
    SELECT id INTO v_sak_id
    FROM public.debate_summary_drafts
    WHERE package_id = v_package_id AND draft_kind = 'sak_kobling';
  END IF;

  UPDATE public.debate_summary_drafts
  SET
    review_status = CASE WHEN published THEN review_status ELSE 'draft' END,
    sak_link_status = CASE
      WHEN published OR sak_link_status IN ('accepted', 'rejected') THEN sak_link_status
      ELSE 'pending'
    END,
    updated_at = now()
  WHERE package_id = v_package_id
    AND NOT published
    AND review_status NOT IN ('discarded');

  RETURN jsonb_build_object(
    'ok', true,
    'package_id', v_package_id,
    'draft_ids', jsonb_build_object(
      'blog', v_blog_id,
      'folkets_mening', v_opinion_id,
      'sak_kobling', v_sak_id
    )
  );
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_uuid');
END;
$$;

REVOKE ALL ON FUNCTION public.n8n_upsert_debate_summary_package(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_upsert_debate_summary_package(jsonb) TO service_role;

COMMIT;