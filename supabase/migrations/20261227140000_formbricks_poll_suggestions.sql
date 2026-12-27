-- Formbricks: avstemningsutkast foreslått av admin — eies av Mathias for godkjenning.
-- Minimalt PII: ingen rå svar, kun aggregerte forslag.

CREATE TABLE IF NOT EXISTS public.formbricks_poll_draft_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id text NOT NULL,
  survey_name text NOT NULL,
  suggested_title text NOT NULL,
  suggested_question text NOT NULL,
  theme_summary text NOT NULL,
  response_sample_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'dismissed', 'approved')),
  approved_poll_id uuid REFERENCES public.polls (id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS formbricks_poll_draft_suggestions_status_created_idx
  ON public.formbricks_poll_draft_suggestions (status, created_at DESC);

ALTER TABLE public.formbricks_poll_draft_suggestions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.formbricks_poll_draft_suggestions FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.formbricks_poll_draft_suggestions TO service_role;
GRANT SELECT ON TABLE public.formbricks_poll_draft_suggestions TO authenticated;

DROP POLICY IF EXISTS formbricks_poll_draft_suggestions_admin_read
  ON public.formbricks_poll_draft_suggestions;
CREATE POLICY formbricks_poll_draft_suggestions_admin_read
  ON public.formbricks_poll_draft_suggestions
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

COMMENT ON TABLE public.formbricks_poll_draft_suggestions IS
  'Avstemningsutkast foreslått fra Formbricks-innsikt i fm-admin. Publiseres ikke automatisk.';

-- Atomisk godkjenning/avvisning (én transaksjon — unngår dupliserte polls).
CREATE OR REPLACE FUNCTION public.formbricks_approve_poll_suggestion(
  p_suggestion_id uuid,
  p_admin_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.formbricks_poll_draft_suggestions%ROWTYPE;
  v_poll_id uuid;
  v_meta jsonb;
  v_question text;
  v_summary text;
BEGIN
  IF p_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'formbricks_invalid_admin';
  END IF;

  SELECT *
  INTO v_row
  FROM public.formbricks_poll_draft_suggestions
  WHERE id = p_suggestion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'formbricks_not_found';
  END IF;

  IF v_row.status = 'approved' THEN
    IF v_row.approved_poll_id IS NOT NULL THEN
      RETURN v_row.approved_poll_id;
    END IF;
    RAISE EXCEPTION 'formbricks_not_pending';
  END IF;

  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'formbricks_not_pending';
  END IF;

  v_question := trim(v_row.suggested_question);
  v_summary := left(trim(v_row.theme_summary), 2000);

  IF char_length(v_question) < 8 THEN
    RAISE EXCEPTION 'formbricks_invalid_question';
  END IF;
  IF char_length(v_question) > 130 THEN
    RAISE EXCEPTION 'formbricks_question_too_long';
  END IF;

  v_meta := jsonb_build_object(
    'origin', 'formbricks',
    'formbricks_suggestion_id', v_row.id,
    'survey_id', v_row.survey_id,
    'survey_name', v_row.survey_name,
    'formbricks_headline', left(trim(v_row.suggested_title), 200)
  );

  INSERT INTO public.polls (
    track,
    status,
    title,
    neutral_summary,
    source_urls,
    generation_metadata,
    created_by
  )
  VALUES (
    'citizen',
    'draft',
    v_question,
    v_summary,
    '[]'::jsonb,
    v_meta,
    p_admin_user_id
  )
  RETURNING id INTO v_poll_id;

  UPDATE public.formbricks_poll_draft_suggestions
  SET
    status = 'approved',
    approved_poll_id = v_poll_id,
    updated_at = now()
  WHERE id = p_suggestion_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'formbricks_concurrent_update';
  END IF;

  RETURN v_poll_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.formbricks_dismiss_poll_suggestion(
  p_suggestion_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.formbricks_poll_draft_suggestions%ROWTYPE;
BEGIN
  SELECT *
  INTO v_row
  FROM public.formbricks_poll_draft_suggestions
  WHERE id = p_suggestion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'formbricks_not_found';
  END IF;

  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'formbricks_not_pending';
  END IF;

  UPDATE public.formbricks_poll_draft_suggestions
  SET status = 'dismissed', updated_at = now()
  WHERE id = p_suggestion_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'formbricks_concurrent_update';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.formbricks_update_poll_suggestion(
  p_suggestion_id uuid,
  p_suggested_title text,
  p_suggested_question text,
  p_theme_summary text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.formbricks_poll_draft_suggestions%ROWTYPE;
BEGIN
  SELECT *
  INTO v_row
  FROM public.formbricks_poll_draft_suggestions
  WHERE id = p_suggestion_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'formbricks_not_found';
  END IF;

  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'formbricks_not_pending';
  END IF;

  IF char_length(trim(coalesce(p_suggested_title, ''))) < 2 THEN
    RAISE EXCEPTION 'formbricks_invalid_headline';
  END IF;
  IF char_length(trim(coalesce(p_suggested_question, ''))) < 8 THEN
    RAISE EXCEPTION 'formbricks_invalid_question';
  END IF;
  IF char_length(trim(coalesce(p_suggested_question, ''))) > 130 THEN
    RAISE EXCEPTION 'formbricks_question_too_long';
  END IF;
  IF char_length(trim(coalesce(p_theme_summary, ''))) < 10 THEN
    RAISE EXCEPTION 'formbricks_invalid_summary';
  END IF;

  UPDATE public.formbricks_poll_draft_suggestions
  SET
    suggested_title = left(trim(p_suggested_title), 200),
    suggested_question = trim(p_suggested_question),
    theme_summary = left(trim(p_theme_summary), 2000),
    updated_at = now()
  WHERE id = p_suggestion_id
    AND status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.formbricks_approve_poll_suggestion(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.formbricks_dismiss_poll_suggestion(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.formbricks_update_poll_suggestion(uuid, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.formbricks_approve_poll_suggestion(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.formbricks_dismiss_poll_suggestion(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.formbricks_update_poll_suggestion(uuid, text, text, text) TO service_role;