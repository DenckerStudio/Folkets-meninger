-- site_feedback: kategori skjevhet + admin-innboks (status, håndtert-felter). Manuell apply på prod.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.site_feedback
  DROP CONSTRAINT IF EXISTS site_feedback_category_check;

ALTER TABLE public.site_feedback
  ADD CONSTRAINT site_feedback_category_check
  CHECK (category IN ('idé', 'feil', 'spørsmål', 'skjevhet', 'personvern', 'annet'));

ALTER TABLE public.site_feedback
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ny',
  ADD COLUMN IF NOT EXISTS handled_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS handled_by uuid NULL REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.site_feedback
  DROP CONSTRAINT IF EXISTS site_feedback_status_check;

ALTER TABLE public.site_feedback
  ADD CONSTRAINT site_feedback_status_check
  CHECK (status IN ('ny', 'lest', 'besvart'));

CREATE INDEX IF NOT EXISTS site_feedback_status_created_at_idx
  ON public.site_feedback (status, created_at DESC);

ALTER TABLE public.site_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_feedback_service ON public.site_feedback;
CREATE POLICY site_feedback_service ON public.site_feedback
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.site_feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.site_feedback TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';