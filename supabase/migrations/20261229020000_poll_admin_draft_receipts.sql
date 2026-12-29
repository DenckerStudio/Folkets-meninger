-- Admin-only fact receipts for poll drafts (never exposed via polls RLS).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.poll_admin_draft_receipts (
  poll_id uuid PRIMARY KEY REFERENCES public.polls (id) ON DELETE CASCADE,
  candidate_id uuid REFERENCES public.poll_threshold_candidates (id) ON DELETE SET NULL,
  receipt text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS poll_admin_draft_receipts_candidate_idx
  ON public.poll_admin_draft_receipts (candidate_id)
  WHERE candidate_id IS NOT NULL;

ALTER TABLE public.poll_admin_draft_receipts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.poll_admin_draft_receipts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.poll_admin_draft_receipts TO service_role;

COMMIT;