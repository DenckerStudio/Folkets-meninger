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