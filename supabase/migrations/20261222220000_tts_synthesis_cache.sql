-- Cached Piper TTS output per content hash (service_role only).

CREATE TABLE IF NOT EXISTS public.tts_synthesis_cache (
  content_hash text PRIMARY KEY,
  content_type text NOT NULL CHECK (content_type IN ('blogg', 'sak')),
  content_id text NOT NULL,
  voice text NOT NULL,
  audio bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tts_synthesis_cache_content
  ON public.tts_synthesis_cache (content_type, content_id);

ALTER TABLE public.tts_synthesis_cache ENABLE ROW LEVEL SECURITY;

-- No policies for anon/authenticated: only service_role may read/write.
REVOKE ALL ON TABLE public.tts_synthesis_cache FROM PUBLIC;
REVOKE ALL ON TABLE public.tts_synthesis_cache FROM anon;
REVOKE ALL ON TABLE public.tts_synthesis_cache FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tts_synthesis_cache TO service_role;