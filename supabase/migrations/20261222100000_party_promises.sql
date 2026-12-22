-- Partiprogram-løfter for Løftesjekk / Ord vs. handling. Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- party_promises
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.party_promises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  party_code text NOT NULL,
  party_name text NOT NULL,
  period text NOT NULL DEFAULT '2025-2029',
  program_title text NOT NULL,
  source_url text NOT NULL,
  chapter text,
  topic_tags text[] NOT NULL DEFAULT '{}',
  promise_text text NOT NULL,
  summary text,
  page_number integer,
  extracted_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT party_promises_party_code_nonempty CHECK (char_length(btrim(party_code)) > 0),
  CONSTRAINT party_promises_party_name_nonempty CHECK (char_length(btrim(party_name)) > 0),
  CONSTRAINT party_promises_period_nonempty CHECK (char_length(btrim(period)) > 0),
  CONSTRAINT party_promises_program_title_nonempty CHECK (char_length(btrim(program_title)) > 0),
  CONSTRAINT party_promises_source_url_nonempty CHECK (char_length(btrim(source_url)) > 0),
  CONSTRAINT party_promises_promise_text_nonempty CHECK (char_length(btrim(promise_text)) > 0),
  CONSTRAINT party_promises_extracted_hash_nonempty CHECK (char_length(btrim(extracted_hash)) > 0),
  CONSTRAINT party_promises_extracted_hash_unique UNIQUE (extracted_hash)
);

CREATE INDEX IF NOT EXISTS party_promises_party_code_period_idx
  ON public.party_promises (party_code, period);

CREATE INDEX IF NOT EXISTS party_promises_party_code_period_created_idx
  ON public.party_promises (party_code, period, created_at DESC);

CREATE INDEX IF NOT EXISTS party_promises_topic_tags_gin_idx
  ON public.party_promises USING gin (topic_tags);

ALTER TABLE public.party_promises ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.party_promises FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.party_promises TO anon, authenticated;
GRANT ALL ON TABLE public.party_promises TO service_role;

DROP POLICY IF EXISTS party_promises_public_read ON public.party_promises;
CREATE POLICY party_promises_public_read
  ON public.party_promises
  FOR SELECT
  TO anon, authenticated
  USING (id IS NOT NULL);

COMMIT;