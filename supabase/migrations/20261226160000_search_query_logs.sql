-- Anonymiserte tverrsøk (ingen bruker-ID, IP eller PII).
CREATE TABLE IF NOT EXISTS public.search_query_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  query text NOT NULL CHECK (char_length(query) >= 2 AND char_length(query) <= 120),
  result_count int NOT NULL DEFAULT 0 CHECK (result_count >= 0),
  matched_kind text,
  matched_entity_hint text
);

CREATE INDEX IF NOT EXISTS search_query_logs_created_at_idx
  ON public.search_query_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS search_query_logs_query_created_idx
  ON public.search_query_logs (query, created_at DESC);

ALTER TABLE public.search_query_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS search_query_logs_service ON public.search_query_logs;
CREATE POLICY search_query_logs_service ON public.search_query_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.search_query_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.search_query_logs TO service_role;