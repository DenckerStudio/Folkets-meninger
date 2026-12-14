-- Nyhetsbrev: påmelding uten konto, dobbel bekreftelse. Kun service_role (API).
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  confirmation_token_hash text NULL,
  confirmation_token_expires_at timestamptz NULL,
  unsubscribe_token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz NULL,
  unsubscribed_at timestamptz NULL,
  CONSTRAINT newsletter_subscribers_email_key UNIQUE (email),
  CONSTRAINT newsletter_subscribers_email_lowercase_check CHECK (email = lower(email)),
  CONSTRAINT newsletter_subscribers_status_check CHECK (
    status IN ('pending', 'confirmed', 'unsubscribed')
  )
);

CREATE INDEX IF NOT EXISTS newsletter_subscribers_status_created_at_idx
  ON public.newsletter_subscribers (status, created_at DESC);

CREATE INDEX IF NOT EXISTS newsletter_subscribers_confirmation_token_hash_idx
  ON public.newsletter_subscribers (confirmation_token_hash)
  WHERE confirmation_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS newsletter_subscribers_unsubscribe_token_hash_idx
  ON public.newsletter_subscribers (unsubscribe_token_hash);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.newsletter_subscribers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.newsletter_subscribers TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';