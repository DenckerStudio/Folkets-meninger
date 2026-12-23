-- Kontakt oss-skjema (sidebar-modal) — kun service_role via API.
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  category text NOT NULL DEFAULT 'generelt'
    CHECK (category IN ('generelt', 'sporsmal', 'feil', 'presse', 'samarbeid', 'annet')),
  subject text,
  message text NOT NULL,
  page_url text,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'ny'
    CHECK (status IN ('ny', 'lest', 'besvart', 'arkivert')),
  admin_notes text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_messages_status_created_at_idx
  ON public.contact_messages (status, created_at DESC);

CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx
  ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS contact_messages_service ON public.contact_messages;
CREATE POLICY contact_messages_service ON public.contact_messages
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.contact_messages TO service_role;

DROP TRIGGER IF EXISTS contact_messages_set_updated_at ON public.contact_messages;
CREATE TRIGGER contact_messages_set_updated_at
  BEFORE UPDATE ON public.contact_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();