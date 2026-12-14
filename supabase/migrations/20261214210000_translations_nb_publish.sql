-- Utvid issue_translations (nb/nn) og n8n RPC-er med valgfri published / clear_reasons.
-- Manuell apply på prod (Coolify Expert).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- issue_translations — nb/nn aktive; en kun for historiske rader
-- ---------------------------------------------------------------------------
ALTER TABLE public.issue_translations
  DROP CONSTRAINT IF EXISTS issue_translations_lang_check;

ALTER TABLE public.issue_translations
  ADD CONSTRAINT issue_translations_lang_check
  CHECK (lang IN ('nb', 'nn', 'en'));

UPDATE issue_translations
SET published = false
WHERE lang = 'en';

-- ---------------------------------------------------------------------------
-- n8n_set_issue_content_draft — published, clear_reasons (quality), clear_seo (alle kind)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text
);
DROP FUNCTION IF EXISTS public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text, boolean, boolean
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
  p_model text,
  p_published boolean DEFAULT NULL,
  p_clear_reasons boolean DEFAULT false,
  p_clear_seo boolean DEFAULT false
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

  INSERT INTO issue_content_drafts (issue_id, updated_at)
  VALUES (v_issue_id, now())
  ON CONFLICT (issue_id) DO NOTHING;

  IF v_kind = 'quality' THEN
    UPDATE public.issue_content_drafts d
    SET
      quality_flag = COALESCE(p_quality_flag, d.quality_flag),
      quality_reason = CASE
        WHEN p_clear_reasons THEN NULL
        ELSE COALESCE(v_quality_reason, d.quality_reason)
      END,
      neutrality_flag = COALESCE(p_neutrality_flag, d.neutrality_flag),
      neutrality_reason = CASE
        WHEN p_clear_reasons THEN NULL
        ELSE COALESCE(v_neutrality_reason, d.neutrality_reason)
      END,
      quality_model = COALESCE(v_model, d.quality_model),
      quality_updated_at = now(),
      published = CASE WHEN p_published IS NULL THEN d.published ELSE coalesce(p_published, false) END,
      published_at = CASE
        WHEN p_published IS NULL THEN d.published_at
        WHEN coalesce(p_published, false) THEN now()
        ELSE NULL
      END,
      seo_description = CASE WHEN p_clear_seo THEN NULL ELSE d.seo_description END,
      seo_model = CASE WHEN p_clear_seo THEN NULL ELSE d.seo_model END,
      seo_updated_at = CASE WHEN p_clear_seo THEN now() ELSE d.seo_updated_at END,
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  ELSIF v_kind = 'tags' THEN
    UPDATE public.issue_content_drafts d
    SET
      tags = COALESCE(p_tags, d.tags),
      similar_issue_ids = COALESCE(p_similar_issue_ids, d.similar_issue_ids),
      tags_model = COALESCE(v_model, d.tags_model),
      tags_updated_at = now(),
      published = CASE WHEN p_published IS NULL THEN d.published ELSE coalesce(p_published, false) END,
      published_at = CASE
        WHEN p_published IS NULL THEN d.published_at
        WHEN coalesce(p_published, false) THEN now()
        ELSE NULL
      END,
      seo_description = CASE WHEN p_clear_seo THEN NULL ELSE d.seo_description END,
      seo_model = CASE WHEN p_clear_seo THEN NULL ELSE d.seo_model END,
      seo_updated_at = CASE WHEN p_clear_seo THEN now() ELSE d.seo_updated_at END,
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  ELSE
    UPDATE public.issue_content_drafts d
    SET
      seo_description = CASE
        WHEN p_clear_seo THEN NULL
        ELSE COALESCE(v_seo, d.seo_description)
      END,
      seo_model = CASE
        WHEN p_clear_seo THEN NULL
        ELSE COALESCE(v_model, d.seo_model)
      END,
      seo_updated_at = now(),
      published = CASE WHEN p_published IS NULL THEN d.published ELSE coalesce(p_published, false) END,
      published_at = CASE
        WHEN p_published IS NULL THEN d.published_at
        WHEN coalesce(p_published, false) THEN now()
        ELSE NULL
      END,
      updated_at = now()
    WHERE d.issue_id = v_issue_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'issue_id', v_issue_id, 'kind', v_kind);
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text, boolean, boolean, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_issue_content_draft(
  text, text, boolean, text, boolean, text, text[], text[], text, text, boolean, boolean, boolean
) TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_set_issue_translation — nb/nn; valgfri published
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.n8n_set_issue_translation(text, text, text, text, text);

CREATE OR REPLACE FUNCTION public.n8n_set_issue_translation(
  p_issue_id text,
  p_lang text,
  p_title text,
  p_summary text,
  p_model text,
  p_published boolean DEFAULT NULL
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
  IF v_lang IS NULL OR v_lang NOT IN ('nb', 'nn') THEN
    RAISE EXCEPTION 'invalid_lang: %', coalesce(v_lang, '');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stortinget_issues WHERE id = v_issue_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'issue_id', v_issue_id);
  END IF;

  v_title := nullif(btrim(coalesce(p_title, '')), '');
  v_summary := nullif(btrim(coalesce(p_summary, '')), '');
  v_model := nullif(btrim(coalesce(p_model, '')), '');

  INSERT INTO issue_translations (
    issue_id,
    lang,
    title,
    summary,
    machine_translated,
    model,
    updated_at,
    published
  )
  VALUES (
    v_issue_id,
    v_lang,
    v_title,
    v_summary,
    true,
    v_model,
    now(),
    coalesce(p_published, false)
  )
  ON CONFLICT (issue_id, lang) DO UPDATE
  SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    machine_translated = EXCLUDED.machine_translated,
    model = EXCLUDED.model,
    updated_at = now(),
    published = CASE
      WHEN p_published IS NULL THEN issue_translations.published
      ELSE p_published
    END;

  RETURN jsonb_build_object('ok', true, 'issue_id', v_issue_id, 'lang', v_lang);
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_issue_translation(text, text, text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_issue_translation(text, text, text, text, text, boolean)
  TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;