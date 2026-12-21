-- NRK Debatten: politiker i media + nrk_debatten som ekstern signaltype. Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- politician_media_appearances
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.politician_media_appearances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  politician_id text NOT NULL,
  source text NOT NULL DEFAULT 'nrk_debatten',
  episode_prf_id text NOT NULL,
  episode_title text NOT NULL,
  air_date date NOT NULL,
  topic text NOT NULL,
  summary_stance text NOT NULL,
  source_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT politician_media_appearances_politician_id_nonempty CHECK (char_length(btrim(politician_id)) > 0),
  CONSTRAINT politician_media_appearances_episode_prf_id_nonempty CHECK (char_length(btrim(episode_prf_id)) > 0),
  CONSTRAINT politician_media_appearances_episode_title_nonempty CHECK (char_length(btrim(episode_title)) > 0),
  CONSTRAINT politician_media_appearances_topic_nonempty CHECK (char_length(btrim(topic)) > 0),
  CONSTRAINT politician_media_appearances_summary_stance_nonempty CHECK (char_length(btrim(summary_stance)) > 0),
  CONSTRAINT politician_media_appearances_source_url_nonempty CHECK (char_length(btrim(source_url)) > 0),
  CONSTRAINT politician_media_appearances_politician_source_episode_topic_unique
    UNIQUE (politician_id, source, episode_prf_id, topic)
);

CREATE INDEX IF NOT EXISTS politician_media_appearances_politician_air_date_idx
  ON public.politician_media_appearances (politician_id, air_date DESC);

CREATE INDEX IF NOT EXISTS politician_media_appearances_episode_prf_id_idx
  ON public.politician_media_appearances (episode_prf_id);

CREATE INDEX IF NOT EXISTS politician_media_appearances_air_date_idx
  ON public.politician_media_appearances (air_date DESC);

ALTER TABLE public.politician_media_appearances ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.politician_media_appearances FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.politician_media_appearances TO anon, authenticated;
GRANT ALL ON TABLE public.politician_media_appearances TO service_role;

DROP POLICY IF EXISTS politician_media_appearances_public_read ON public.politician_media_appearances;
CREATE POLICY politician_media_appearances_public_read
  ON public.politician_media_appearances
  FOR SELECT
  TO anon, authenticated
  USING (id IS NOT NULL);

-- ---------------------------------------------------------------------------
-- topic_external_signals: nrk_debatten
-- ---------------------------------------------------------------------------
ALTER TABLE public.topic_external_signals
  DROP CONSTRAINT IF EXISTS topic_external_signals_kind_check;

ALTER TABLE public.topic_external_signals
  ADD CONSTRAINT topic_external_signals_kind_check CHECK (
    kind IN (
      'regjeringen_horing',
      'stortinget_kalender',
      'rss_headline',
      'stortinget_sak',
      'nrk_debatten'
    )
  );

COMMIT;