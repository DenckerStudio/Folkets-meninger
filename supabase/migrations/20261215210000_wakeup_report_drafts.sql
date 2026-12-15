-- Vekkerklokke: rapportutkast (admin, aldri auto-sendt) + utvidet debattoppsummering.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.debate_summary_packages
  ADD COLUMN IF NOT EXISTS endringsonske boolean;

ALTER TABLE public.debate_summary_packages
  ADD COLUMN IF NOT EXISTS engasjement integer;

ALTER TABLE public.debate_summary_packages
  ADD COLUMN IF NOT EXISTS lovhenvisning jsonb;

ALTER TABLE public.debate_summary_packages
  DROP CONSTRAINT IF EXISTS debate_summary_packages_engasjement_check;

ALTER TABLE public.debate_summary_packages
  ADD CONSTRAINT debate_summary_packages_engasjement_check
  CHECK (engasjement IS NULL OR engasjement >= 0);

-- ---------------------------------------------------------------------------
-- wakeup_report_drafts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wakeup_report_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  research_topic_id uuid NOT NULL REFERENCES public.research_topics (id) ON DELETE CASCADE,
  review_status text NOT NULL DEFAULT 'draft',
  published boolean NOT NULL DEFAULT false,
  tema text NOT NULL DEFAULT '',
  standpunkt text,
  omfang jsonb NOT NULL DEFAULT '{}'::jsonb,
  argumenter_for jsonb NOT NULL DEFAULT '[]'::jsonb,
  argumenter_mot jsonb NOT NULL DEFAULT '[]'::jsonb,
  lovhenvisning jsonb,
  finnes_horing_sak_avstemning jsonb,
  etikett text,
  seriousness_score smallint,
  period_start date,
  period_end date,
  webhook_dispatched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wakeup_report_drafts_request_id_unique UNIQUE (request_id),
  CONSTRAINT wakeup_report_drafts_review_status_check CHECK (review_status = 'draft'),
  CONSTRAINT wakeup_report_drafts_published_check CHECK (published = false),
  CONSTRAINT wakeup_report_drafts_seriousness_score_check
    CHECK (seriousness_score IS NULL OR (seriousness_score >= 0 AND seriousness_score <= 100))
);

CREATE INDEX IF NOT EXISTS wakeup_report_drafts_topic_updated_idx
  ON public.wakeup_report_drafts (research_topic_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS wakeup_report_drafts_updated_idx
  ON public.wakeup_report_drafts (updated_at DESC);

ALTER TABLE public.wakeup_report_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wakeup_report_drafts_admin_select ON public.wakeup_report_drafts;
CREATE POLICY wakeup_report_drafts_admin_select ON public.wakeup_report_drafts
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.wakeup_report_drafts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.wakeup_report_drafts TO service_role;
GRANT SELECT ON TABLE public.wakeup_report_drafts TO authenticated;

DROP TRIGGER IF EXISTS wakeup_report_drafts_updated_at ON public.wakeup_report_drafts;
CREATE TRIGGER wakeup_report_drafts_updated_at
  BEFORE UPDATE ON public.wakeup_report_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- n8n_upsert_wakeup_report
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.n8n_upsert_wakeup_report(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_request_id text;
  v_tema text;
  v_standpunkt text;
  v_topic_id uuid;
  v_omfang jsonb;
  v_argumenter_for jsonb;
  v_argumenter_mot jsonb;
  v_lov jsonb;
  v_finnes jsonb;
  v_etikett text;
  v_row_id uuid;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
  END IF;

  v_request_id := nullif(btrim(p ->> 'request_id'), '');
  IF v_request_id IS NULL OR length(v_request_id) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_request_id');
  END IF;

  v_tema := coalesce(nullif(btrim(p ->> 'tema'), ''), '');
  IF v_tema = '' OR length(v_tema) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_tema');
  END IF;

  v_standpunkt := nullif(btrim(p ->> 'standpunkt'), '');
  IF v_standpunkt IS NOT NULL AND length(v_standpunkt) > 2000 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_standpunkt');
  END IF;

  v_topic_id := nullif(btrim(p ->> 'research_topic_id'), '')::uuid;
  IF v_topic_id IS NULL THEN
    v_topic_id := nullif(btrim(p ->> 'tema_id'), '')::uuid;
  END IF;

  IF v_topic_id IS NULL THEN
    SELECT research_topic_id INTO v_topic_id
    FROM public.wakeup_report_drafts
    WHERE request_id = v_request_id;
  END IF;

  IF v_topic_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.research_topics WHERE id = v_topic_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'research_topic_not_found');
  END IF;

  v_omfang := coalesce(p -> 'omfang', '{}'::jsonb);
  IF jsonb_typeof(v_omfang) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_omfang');
  END IF;

  v_argumenter_for := coalesce(p -> 'argumenter_for', '[]'::jsonb);
  v_argumenter_mot := coalesce(p -> 'argumenter_mot', '[]'::jsonb);
  IF jsonb_typeof(v_argumenter_for) <> 'array' OR jsonb_typeof(v_argumenter_mot) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_argumenter');
  END IF;

  IF p ? 'lovhenvisning' AND p -> 'lovhenvisning' IS NOT NULL THEN
    v_lov := p -> 'lovhenvisning';
    IF jsonb_typeof(v_lov) <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_lovhenvisning');
    END IF;
  ELSE
    v_lov := NULL;
  END IF;

  IF p ? 'finnes_horing_sak_avstemning' THEN
    v_finnes := p -> 'finnes_horing_sak_avstemning';
    IF jsonb_typeof(v_finnes) <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_finnes_horing_sak_avstemning');
    END IF;
  ELSE
    v_finnes := NULL;
  END IF;

  v_etikett := nullif(btrim(p ->> 'etikett'), '');

  INSERT INTO public.wakeup_report_drafts (
    request_id,
    research_topic_id,
    review_status,
    published,
    tema,
    standpunkt,
    omfang,
    argumenter_for,
    argumenter_mot,
    lovhenvisning,
    finnes_horing_sak_avstemning,
    etikett,
    seriousness_score,
    period_start,
    period_end
  )
  VALUES (
    v_request_id,
    v_topic_id,
    'draft',
    false,
    v_tema,
    v_standpunkt,
    v_omfang,
    v_argumenter_for,
    v_argumenter_mot,
    v_lov,
    v_finnes,
    v_etikett,
    CASE
      WHEN p ? 'seriousness_score' AND (p ->> 'seriousness_score') ~ '^-?[0-9]+$'
        THEN (p ->> 'seriousness_score')::smallint
      ELSE NULL
    END,
    CASE WHEN p ? 'period_start' THEN (p ->> 'period_start')::date ELSE NULL END,
    CASE WHEN p ? 'period_end' THEN (p ->> 'period_end')::date ELSE NULL END
  )
  ON CONFLICT (request_id) DO UPDATE SET
    tema = EXCLUDED.tema,
    standpunkt = EXCLUDED.standpunkt,
    omfang = EXCLUDED.omfang,
    argumenter_for = EXCLUDED.argumenter_for,
    argumenter_mot = EXCLUDED.argumenter_mot,
    lovhenvisning = EXCLUDED.lovhenvisning,
    finnes_horing_sak_avstemning = EXCLUDED.finnes_horing_sak_avstemning,
    etikett = EXCLUDED.etikett,
    seriousness_score = COALESCE(EXCLUDED.seriousness_score, public.wakeup_report_drafts.seriousness_score),
    period_start = COALESCE(EXCLUDED.period_start, public.wakeup_report_drafts.period_start),
    period_end = COALESCE(EXCLUDED.period_end, public.wakeup_report_drafts.period_end),
    updated_at = now()
  RETURNING id INTO v_row_id;

  RETURN jsonb_build_object('ok', true, 'id', v_row_id, 'request_id', v_request_id);
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_uuid');
END;
$$;

REVOKE ALL ON FUNCTION public.n8n_upsert_wakeup_report(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_upsert_wakeup_report(jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_upsert_debate_summary_package (+ endringsonske, engasjement, lovhenvisning)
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
  v_endringsonske boolean;
  v_engasjement integer;
  v_lov jsonb;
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

  IF p ? 'endringsonske' AND p ->> 'endringsonske' IS NOT NULL THEN
    BEGIN
      v_endringsonske := (p ->> 'endringsonske')::boolean;
    EXCEPTION
      WHEN others THEN
        RETURN jsonb_build_object('ok', false, 'error', 'invalid_endringsonske');
    END;
  ELSE
    v_endringsonske := NULL;
  END IF;

  IF p ? 'engasjement' AND p ->> 'engasjement' IS NOT NULL THEN
    BEGIN
      v_engasjement := (p ->> 'engasjement')::integer;
    EXCEPTION
      WHEN others THEN
        RETURN jsonb_build_object('ok', false, 'error', 'invalid_engasjement');
    END;
    IF v_engasjement < 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_engasjement');
    END IF;
  ELSE
    v_engasjement := NULL;
  END IF;

  IF p ? 'lovhenvisning' AND p -> 'lovhenvisning' IS NOT NULL THEN
    v_lov := p -> 'lovhenvisning';
    IF jsonb_typeof(v_lov) <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_lovhenvisning');
    END IF;
  ELSE
    v_lov := NULL;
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
      endringsonske,
      engasjement,
      lovhenvisning,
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
      v_endringsonske,
      v_engasjement,
      v_lov,
      v_model,
      v_run_id
    )
    ON CONFLICT (research_topic_id, period_start, period_end)
      WHERE research_topic_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
      analyzed_comment_count = EXCLUDED.analyzed_comment_count,
      endringsonske = COALESCE(EXCLUDED.endringsonske, public.debate_summary_packages.endringsonske),
      engasjement = COALESCE(EXCLUDED.engasjement, public.debate_summary_packages.engasjement),
      lovhenvisning = COALESCE(EXCLUDED.lovhenvisning, public.debate_summary_packages.lovhenvisning),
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
      endringsonske,
      engasjement,
      lovhenvisning,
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
      v_endringsonske,
      v_engasjement,
      v_lov,
      v_model,
      v_run_id
    )
    ON CONFLICT (reddit_signal_id, period_start, period_end)
      WHERE reddit_signal_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
      analyzed_comment_count = EXCLUDED.analyzed_comment_count,
      endringsonske = COALESCE(EXCLUDED.endringsonske, public.debate_summary_packages.endringsonske),
      engasjement = COALESCE(EXCLUDED.engasjement, public.debate_summary_packages.engasjement),
      lovhenvisning = COALESCE(EXCLUDED.lovhenvisning, public.debate_summary_packages.lovhenvisning),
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