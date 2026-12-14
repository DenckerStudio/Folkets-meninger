-- n8n GPU-forslag: site_feedback-forslag, sak-innholdsutkast og maskinoversettelser.
-- Manuell apply på prod (Coolify Expert).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- site_feedback — forslag fra n8n (endrer ikke status)
-- ---------------------------------------------------------------------------
ALTER TABLE public.site_feedback
  ADD COLUMN IF NOT EXISTS suggested_category text NULL,
  ADD COLUMN IF NOT EXISTS suggested_duplicate_of uuid NULL
    REFERENCES public.site_feedback (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS suggested_spam boolean NULL,
  ADD COLUMN IF NOT EXISTS suggested_privacy_flag boolean NULL,
  ADD COLUMN IF NOT EXISTS suggestion_model text NULL,
  ADD COLUMN IF NOT EXISTS suggested_at timestamptz NULL;

ALTER TABLE public.site_feedback
  DROP CONSTRAINT IF EXISTS site_feedback_suggested_category_check;

ALTER TABLE public.site_feedback
  ADD CONSTRAINT site_feedback_suggested_category_check
  CHECK (
    suggested_category IS NULL
    OR suggested_category IN ('idé', 'feil', 'spørsmål', 'skjevhet', 'personvern', 'annet')
  );

COMMENT ON COLUMN public.site_feedback.suggested_category IS
  'n8n-forslag til kategori; endrer ikke category.';
COMMENT ON COLUMN public.site_feedback.suggested_duplicate_of IS
  'n8n-forslag: mulig duplikat av annet innspill.';

-- ---------------------------------------------------------------------------
-- issue_content_drafts — kvalitet/nøytralitet og SEO-utkast (admin publiserer SEO)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.issue_content_drafts (
  issue_id text PRIMARY KEY
    REFERENCES public.stortinget_issues (id) ON DELETE CASCADE,
  quality_flag boolean NULL,
  quality_reason text NULL,
  neutrality_flag boolean NULL,
  neutrality_reason text NULL,
  tags text[] NULL,
  similar_issue_ids text[] NULL,
  seo_description text NULL,
  published boolean NOT NULL DEFAULT false,
  published_at timestamptz NULL,
  quality_model text NULL,
  tags_model text NULL,
  seo_model text NULL,
  quality_updated_at timestamptz NULL,
  tags_updated_at timestamptz NULL,
  seo_updated_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.issue_content_drafts
  DROP CONSTRAINT IF EXISTS issue_content_drafts_seo_description_length_check;

ALTER TABLE public.issue_content_drafts
  ADD CONSTRAINT issue_content_drafts_seo_description_length_check
  CHECK (seo_description IS NULL OR char_length(seo_description) <= 160);

ALTER TABLE public.issue_content_drafts
  DROP CONSTRAINT IF EXISTS issue_content_drafts_tags_len_check;

ALTER TABLE public.issue_content_drafts
  ADD CONSTRAINT issue_content_drafts_tags_len_check
  CHECK (tags IS NULL OR cardinality(tags) <= 8);

ALTER TABLE public.issue_content_drafts
  DROP CONSTRAINT IF EXISTS issue_content_drafts_similar_issue_ids_len_check;

ALTER TABLE public.issue_content_drafts
  ADD CONSTRAINT issue_content_drafts_similar_issue_ids_len_check
  CHECK (similar_issue_ids IS NULL OR cardinality(similar_issue_ids) <= 5);

CREATE INDEX IF NOT EXISTS issue_content_drafts_review_queue_idx
  ON public.issue_content_drafts (updated_at DESC)
  WHERE quality_flag IS TRUE OR neutrality_flag IS TRUE;

-- ---------------------------------------------------------------------------
-- issue_translations — maskinoversettelser (kun admin-lesing i denne fasen)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.issue_translations (
  issue_id text NOT NULL
    REFERENCES public.stortinget_issues (id) ON DELETE CASCADE,
  lang text NOT NULL,
  title text NULL,
  summary text NULL,
  machine_translated boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT false,
  model text NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, lang),
  CONSTRAINT issue_translations_lang_check CHECK (lang IN ('nn', 'en'))
);

-- ---------------------------------------------------------------------------
-- RLS + grants (kun service_role)
-- ---------------------------------------------------------------------------
ALTER TABLE public.issue_content_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_translations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS issue_content_drafts_service ON public.issue_content_drafts;
CREATE POLICY issue_content_drafts_service ON public.issue_content_drafts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS issue_translations_service ON public.issue_translations;
CREATE POLICY issue_translations_service ON public.issue_translations
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.issue_content_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.issue_content_drafts TO service_role;

REVOKE ALL ON TABLE public.issue_translations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.issue_translations TO service_role;

-- site_feedback already locked down; ensure UPDATE still for service_role after new cols
REVOKE ALL ON TABLE public.site_feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.site_feedback TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_set_feedback_suggestion (service_role only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.n8n_set_feedback_suggestion(
  p_feedback_id uuid,
  p_category text,
  p_duplicate_of uuid,
  p_spam boolean,
  p_privacy_flag boolean,
  p_model text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id uuid;
  v_category text;
  v_model text;
  v_dup uuid;
  v_rows int;
BEGIN
  v_id := p_feedback_id;
  IF v_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_feedback_id');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.site_feedback WHERE id = v_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'feedback_id', v_id);
  END IF;

  v_category := nullif(btrim(coalesce(p_category, '')), '');
  IF v_category IS NOT NULL AND v_category NOT IN ('idé', 'feil', 'spørsmål', 'skjevhet', 'personvern', 'annet') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_category');
  END IF;

  v_dup := p_duplicate_of;
  IF v_dup IS NOT NULL THEN
    IF v_dup = v_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'duplicate_of_self');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.site_feedback WHERE id = v_dup) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'duplicate_not_found', 'duplicate_of', v_dup);
    END IF;
  END IF;

  v_model := nullif(btrim(coalesce(p_model, '')), '');

  UPDATE public.site_feedback
  SET
    suggested_category = v_category,
    suggested_duplicate_of = v_dup,
    suggested_spam = p_spam,
    suggested_privacy_flag = p_privacy_flag,
    suggestion_model = v_model,
    suggested_at = now()
  WHERE id = v_id;

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'feedback_id', v_id);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'feedback_id', v_id,
    'suggested_category', v_category,
    'suggested_duplicate_of', v_dup,
    'suggested_spam', p_spam,
    'suggested_privacy_flag', p_privacy_flag
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_feedback_suggestion(uuid, text, uuid, boolean, boolean, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_feedback_suggestion(uuid, text, uuid, boolean, boolean, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_set_issue_content_draft — delvis upsert per p_kind; published endres ikke
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.n8n_set_issue_content_draft(
  text, boolean, text, boolean, text, text[], text[], text, text
);

CREATE OR REPLACE FUNCTION public.n8n_set_issue_content_draft(
  p_issue_id text,
  p_kind text,
  p_quality_flag boolean,
  p_quality_reason text,
  p_neutrality_flag boolean,
  p_neutrality_reason text,
  p_tags text[],
  p_similar_issue_ids text[],
  p_seo_description text,
  p_model text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_issue_id text;
  v_kind text;
  v_seo text;
  v_model text;
  v_quality_reason text;
  v_neutrality_reason text;
BEGIN
  v_issue_id := nullif(btrim(coalesce(p_issue_id, '')), '');
  IF v_issue_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_issue_id');
  END IF;

  v_kind := nullif(btrim(coalesce(p_kind, '')), '');
  IF v_kind IS NULL OR v_kind NOT IN ('quality', 'tags', 'seo') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_kind');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stortinget_issues WHERE id = v_issue_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'issue_id', v_issue_id);
  END IF;

  IF p_tags IS NOT NULL AND cardinality(p_tags) > 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'too_many_tags');
  END IF;

  IF p_similar_issue_ids IS NOT NULL AND cardinality(p_similar_issue_ids) > 5 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'too_many_similar_issue_ids');
  END IF;

  v_seo := nullif(btrim(coalesce(p_seo_description, '')), '');
  IF v_kind = 'seo' AND v_seo IS NOT NULL AND char_length(v_seo) > 160 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'seo_description_too_long');
  END IF;

  v_model := nullif(btrim(coalesce(p_model, '')), '');
  v_quality_reason := nullif(btrim(coalesce(p_quality_reason, '')), '');
  v_neutrality_reason := nullif(btrim(coalesce(p_neutrality_reason, '')), '');

  INSERT INTO public.issue_content_drafts (issue_id, updated_at)
  VALUES (v_issue_id, now())
  ON CONFLICT (issue_id) DO NOTHING;

  IF v_kind = 'quality' THEN
    UPDATE public.issue_content_drafts d
    SET
      quality_flag = COALESCE(p_quality_flag, d.quality_flag),
      quality_reason = COALESCE(v_quality_reason, d.quality_reason),
      neutrality_flag = COALESCE(p_neutrality_flag, d.neutrality_flag),
      neutrality_reason = COALESCE(v_neutrality_reason, d.neutrality_reason),
      quality_model = COALESCE(v_model, d.quality_model),
      quality_updated_at = now(),
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  ELSIF v_kind = 'tags' THEN
    UPDATE public.issue_content_drafts d
    SET
      tags = COALESCE(p_tags, d.tags),
      similar_issue_ids = COALESCE(p_similar_issue_ids, d.similar_issue_ids),
      tags_model = COALESCE(v_model, d.tags_model),
      tags_updated_at = now(),
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  ELSE
    UPDATE public.issue_content_drafts d
    SET
      seo_description = COALESCE(v_seo, d.seo_description),
      seo_model = COALESCE(v_model, d.seo_model),
      seo_updated_at = now(),
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'issue_id', v_issue_id, 'kind', v_kind);
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text
) TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_set_issue_translation — upsert; published endres ikke her
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.n8n_set_issue_translation(
  p_issue_id text,
  p_lang text,
  p_title text,
  p_summary text,
  p_model text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_issue_id text;
  v_lang text;
  v_title text;
  v_summary text;
  v_model text;
BEGIN
  v_issue_id := nullif(btrim(coalesce(p_issue_id, '')), '');
  IF v_issue_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_issue_id');
  END IF;

  v_lang := nullif(btrim(coalesce(p_lang, '')), '');
  IF v_lang IS NULL OR v_lang NOT IN ('nn', 'en') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_lang');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stortinget_issues WHERE id = v_issue_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'issue_id', v_issue_id);
  END IF;

  v_title := nullif(btrim(coalesce(p_title, '')), '');
  v_summary := nullif(btrim(coalesce(p_summary, '')), '');
  v_model := nullif(btrim(coalesce(p_model, '')), '');

  INSERT INTO public.issue_translations (
    issue_id,
    lang,
    title,
    summary,
    machine_translated,
    model,
    updated_at
  )
  VALUES (
    v_issue_id,
    v_lang,
    v_title,
    v_summary,
    true,
    v_model,
    now()
  )
  ON CONFLICT (issue_id, lang) DO UPDATE
  SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    machine_translated = EXCLUDED.machine_translated,
    model = EXCLUDED.model,
    updated_at = now();
  -- published bevisst uendret ved upsert

  RETURN jsonb_build_object('ok', true, 'issue_id', v_issue_id, 'lang', v_lang);
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_issue_translation(text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_issue_translation(text, text, text, text, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- admin_set_issue_content_draft_published — kun admin (via API + service_role)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_issue_content_draft_published(
  p_admin_user_id uuid,
  p_issue_id text,
  p_published boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_issue_id text;
  v_rows int;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  PERFORM public.ensure_public_user(v_actor);

  v_issue_id := nullif(btrim(coalesce(p_issue_id, '')), '');
  IF v_issue_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_issue_id');
  END IF;

  UPDATE public.issue_content_drafts
  SET
    published = coalesce(p_published, false),
    published_at = CASE WHEN coalesce(p_published, false) THEN now() ELSE NULL END,
    updated_at = now()
  WHERE issue_id = v_issue_id;

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'issue_id', v_issue_id);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'issue_id', v_issue_id,
    'published', coalesce(p_published, false)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_issue_content_draft_published(uuid, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_issue_content_draft_published(uuid, text, boolean)
  TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;