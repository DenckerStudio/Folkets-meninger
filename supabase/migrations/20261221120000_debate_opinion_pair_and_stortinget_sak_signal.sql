-- Debatt: to folkets_mening-utkast (for/imot) + stortinget_sak som ekstern signaltype. Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- debate_summary_drafts: to meningsutkast per pakke
-- ---------------------------------------------------------------------------
ALTER TABLE public.debate_summary_drafts
  DROP CONSTRAINT IF EXISTS debate_summary_drafts_draft_kind_check;

ALTER TABLE public.debate_summary_drafts
  ADD CONSTRAINT debate_summary_drafts_draft_kind_check CHECK (
    draft_kind IN (
      'blog',
      'folkets_mening',
      'folkets_mening_for',
      'folkets_mening_imot',
      'sak_kobling'
    )
  );

-- ---------------------------------------------------------------------------
-- topic_external_signals: stortinget_sak
-- ---------------------------------------------------------------------------
ALTER TABLE public.topic_external_signals
  DROP CONSTRAINT IF EXISTS topic_external_signals_kind_check;

ALTER TABLE public.topic_external_signals
  ADD CONSTRAINT topic_external_signals_kind_check CHECK (
    kind IN (
      'regjeringen_horing',
      'stortinget_kalender',
      'rss_headline',
      'stortinget_sak'
    )
  );

-- ---------------------------------------------------------------------------
-- n8n_upsert_debate_summary_package — for + imot-utkast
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
  v_opinion_for_id uuid;
  v_opinion_imot_id uuid;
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

  INSERT INTO public.debate_summary_drafts (package_id, draft_kind, opinion_stance)
  VALUES (v_package_id, 'folkets_mening_for', 'for')
  ON CONFLICT (package_id, draft_kind) DO NOTHING
  RETURNING id INTO v_opinion_for_id;

  IF v_opinion_for_id IS NULL THEN
    SELECT id INTO v_opinion_for_id
    FROM public.debate_summary_drafts
    WHERE package_id = v_package_id AND draft_kind = 'folkets_mening_for';
  END IF;

  INSERT INTO public.debate_summary_drafts (package_id, draft_kind, opinion_stance)
  VALUES (v_package_id, 'folkets_mening_imot', 'imot')
  ON CONFLICT (package_id, draft_kind) DO NOTHING
  RETURNING id INTO v_opinion_imot_id;

  IF v_opinion_imot_id IS NULL THEN
    SELECT id INTO v_opinion_imot_id
    FROM public.debate_summary_drafts
    WHERE package_id = v_package_id AND draft_kind = 'folkets_mening_imot';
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
      'folkets_mening_for', v_opinion_for_id,
      'folkets_mening_imot', v_opinion_imot_id,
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