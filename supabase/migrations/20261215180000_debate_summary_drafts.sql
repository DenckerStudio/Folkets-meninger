-- Debattoppsummeringer → admin-utkast (blogg, system-folkets mening, sakskobling). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- Pakker (idempotent per tema/signal + periode)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.debate_summary_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_topic_id uuid REFERENCES public.research_topics (id) ON DELETE CASCADE,
  reddit_signal_id uuid REFERENCES public.reddit_signals (id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  standpoints jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_label text NOT NULL DEFAULT 'Oppsummert fra debatt på nett',
  model text,
  run_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT debate_summary_packages_source_check CHECK (
    (research_topic_id IS NOT NULL AND reddit_signal_id IS NULL)
    OR (research_topic_id IS NULL AND reddit_signal_id IS NOT NULL)
  ),
  CONSTRAINT debate_summary_packages_period_check CHECK (period_end >= period_start),
  CONSTRAINT debate_summary_packages_source_label_check CHECK (
    source_label = 'Oppsummert fra debatt på nett'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS debate_summary_packages_topic_period_idx
  ON public.debate_summary_packages (research_topic_id, period_start, period_end)
  WHERE research_topic_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS debate_summary_packages_signal_period_idx
  ON public.debate_summary_packages (reddit_signal_id, period_start, period_end)
  WHERE reddit_signal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS debate_summary_packages_updated_idx
  ON public.debate_summary_packages (updated_at DESC);

-- ---------------------------------------------------------------------------
-- Utkast (tre typer per pakke)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.debate_summary_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.debate_summary_packages (id) ON DELETE CASCADE,
  draft_kind text NOT NULL CHECK (draft_kind IN ('blog', 'folkets_mening', 'sak_kobling')),
  review_status text NOT NULL DEFAULT 'draft' CHECK (
    review_status IN ('draft', 'discarded', 'approved', 'published')
  ),
  published boolean NOT NULL DEFAULT false,
  source_label text NOT NULL DEFAULT 'Oppsummert fra debatt på nett',
  author_kind text NOT NULL DEFAULT 'system' CHECK (author_kind IN ('system')),
  title text,
  excerpt text,
  body_md text,
  slug text,
  cms_post_id text,
  cms_slug text,
  opinion_stance text CHECK (opinion_stance IS NULL OR opinion_stance IN ('for', 'blank', 'imot')),
  opinion_points jsonb NOT NULL DEFAULT '[]'::jsonb,
  suggested_saker jsonb NOT NULL DEFAULT '[]'::jsonb,
  sak_link_status text NOT NULL DEFAULT 'pending' CHECK (
    sak_link_status IN ('pending', 'accepted', 'rejected')
  ),
  accepted_issue_id text REFERENCES public.stortinget_issues (id) ON DELETE SET NULL,
  published_opinion_id uuid REFERENCES public.citizen_opinions (id) ON DELETE SET NULL,
  discarded_at timestamptz,
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT debate_summary_drafts_package_kind_unique UNIQUE (package_id, draft_kind),
  CONSTRAINT debate_summary_drafts_source_label_check CHECK (
    source_label = 'Oppsummert fra debatt på nett'
  )
);

CREATE INDEX IF NOT EXISTS debate_summary_drafts_package_idx
  ON public.debate_summary_drafts (package_id);

CREATE INDEX IF NOT EXISTS debate_summary_drafts_review_queue_idx
  ON public.debate_summary_drafts (updated_at DESC)
  WHERE review_status = 'draft' AND NOT published;

-- ---------------------------------------------------------------------------
-- Systemgenererte meninger (publisert innhold)
-- ---------------------------------------------------------------------------
ALTER TABLE public.citizen_opinions
  ADD COLUMN IF NOT EXISTS author_kind text NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS source_label text;

ALTER TABLE public.citizen_opinions
  DROP CONSTRAINT IF EXISTS citizen_opinions_author_kind_check;

ALTER TABLE public.citizen_opinions
  ADD CONSTRAINT citizen_opinions_author_kind_check
  CHECK (author_kind IN ('user', 'system'));

ALTER TABLE public.citizen_opinions
  DROP CONSTRAINT IF EXISTS citizen_opinions_author_user_check;

ALTER TABLE public.citizen_opinions
  ADD CONSTRAINT citizen_opinions_author_user_check
  CHECK (
  (author_kind = 'user' AND author_user_id IS NOT NULL)
  OR (author_kind = 'system' AND author_user_id IS NULL)
  );

COMMENT ON COLUMN public.citizen_opinions.author_kind IS
  'user = vanlig innbygger; system = systemgenerert innlegg uten brukerprofil.';
COMMENT ON COLUMN public.citizen_opinions.source_label IS
  'Kildeetikett for systemgenererte innlegg (f.eks. Oppsummert fra debatt på nett).';

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.debate_summary_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.debate_summary_set_updated_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS debate_summary_packages_updated_at ON public.debate_summary_packages;
CREATE TRIGGER debate_summary_packages_updated_at
  BEFORE UPDATE ON public.debate_summary_packages
  FOR EACH ROW
  EXECUTE FUNCTION public.debate_summary_set_updated_at();

DROP TRIGGER IF EXISTS debate_summary_drafts_updated_at ON public.debate_summary_drafts;
CREATE TRIGGER debate_summary_drafts_updated_at
  BEFORE UPDATE ON public.debate_summary_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.debate_summary_set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS + grants
-- ---------------------------------------------------------------------------
ALTER TABLE public.debate_summary_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debate_summary_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS debate_summary_packages_admin_select ON public.debate_summary_packages;
CREATE POLICY debate_summary_packages_admin_select ON public.debate_summary_packages
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS debate_summary_drafts_admin_select ON public.debate_summary_drafts;
CREATE POLICY debate_summary_drafts_admin_select ON public.debate_summary_drafts
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

REVOKE ALL ON TABLE public.debate_summary_packages FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.debate_summary_packages TO service_role;
GRANT SELECT ON TABLE public.debate_summary_packages TO authenticated;

REVOKE ALL ON TABLE public.debate_summary_drafts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.debate_summary_drafts TO service_role;
GRANT SELECT ON TABLE public.debate_summary_drafts TO authenticated;

-- ---------------------------------------------------------------------------
-- n8n_upsert_debate_summary_package (service_role only)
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
      model,
      run_id
    )
    VALUES (
      v_topic_id,
      NULL,
      v_period_start,
      v_period_end,
      v_standpoints,
      v_model,
      v_run_id
    )
    ON CONFLICT (research_topic_id, period_start, period_end)
      WHERE research_topic_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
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
      model,
      run_id
    )
    VALUES (
      NULL,
      v_signal_id,
      v_period_start,
      v_period_end,
      v_standpoints,
      v_model,
      v_run_id
    )
    ON CONFLICT (reddit_signal_id, period_start, period_end)
      WHERE reddit_signal_id IS NOT NULL
    DO UPDATE SET
      standpoints = EXCLUDED.standpoints,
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

-- ---------------------------------------------------------------------------
-- Publiser systemgenerert mening (service_role, kalles fra admin etter godkjenning)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_publish_system_citizen_opinion(
  p_title text,
  p_body text,
  p_stance text,
  p_points jsonb,
  p_stortinget_issue_id text,
  p_source_label text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_title text;
  v_body text;
  v_stance text;
  v_issue_id text;
  v_label text;
  v_point jsonb;
  v_stance_pt text;
  v_text text;
  v_for int := 0;
  v_imot int := 0;
BEGIN
  v_title := btrim(coalesce(p_title, ''));
  v_body := btrim(coalesce(p_body, ''));
  v_stance := btrim(coalesce(p_stance, ''));
  v_issue_id := nullif(btrim(coalesce(p_stortinget_issue_id, '')), '');
  v_label := btrim(coalesce(p_source_label, ''));

  IF char_length(v_title) < 5 OR char_length(v_title) > 200 THEN
    RAISE EXCEPTION 'invalid_title';
  END IF;

  IF char_length(v_body) < 250 OR char_length(v_body) > 4000 THEN
    RAISE EXCEPTION 'invalid_body';
  END IF;

  IF v_stance NOT IN ('for', 'blank', 'imot') THEN
    RAISE EXCEPTION 'invalid_stance';
  END IF;

  IF v_label <> 'Oppsummert fra debatt på nett' THEN
    RAISE EXCEPTION 'invalid_source_label';
  END IF;

  IF jsonb_typeof(coalesce(p_points, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'invalid_points';
  END IF;

  IF jsonb_array_length(coalesce(p_points, '[]'::jsonb)) < 3
     OR jsonb_array_length(coalesce(p_points, '[]'::jsonb)) > 8 THEN
    RAISE EXCEPTION 'invalid_points';
  END IF;

  FOR v_point IN SELECT value FROM jsonb_array_elements(coalesce(p_points, '[]'::jsonb))
  LOOP
    v_stance_pt := btrim(coalesce(v_point ->> 'stance', ''));
    v_text := btrim(coalesce(v_point ->> 'text', ''));
    IF v_stance_pt NOT IN ('for', 'imot') THEN
      RAISE EXCEPTION 'invalid_points';
    END IF;
    IF char_length(v_text) < 12 OR char_length(v_text) > 280 THEN
      RAISE EXCEPTION 'invalid_points';
    END IF;
    IF v_stance_pt = 'for' THEN v_for := v_for + 1; END IF;
    IF v_stance_pt = 'imot' THEN v_imot := v_imot + 1; END IF;
  END LOOP;

  IF v_for < 1 OR v_imot < 1 THEN
    RAISE EXCEPTION 'invalid_points';
  END IF;

  INSERT INTO public.citizen_opinions (
    author_user_id,
    author_kind,
    source_label,
    title,
    body,
    stance,
    stortinget_issue_id,
    points
  )
  VALUES (
    NULL,
    'system',
    v_label,
    v_title,
    v_body,
    v_stance,
    v_issue_id,
    coalesce(p_points, '[]'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_publish_system_citizen_opinion(text, text, text, jsonb, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_publish_system_citizen_opinion(text, text, text, jsonb, text, text)
  TO service_role;

COMMIT;