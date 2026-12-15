-- Eksterne signaler for avstemningsterskel (høring, Stortinget-kalender, RSS).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.topic_external_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  external_id text NOT NULL,
  title text NOT NULL,
  url text NOT NULL,
  source text NOT NULL,
  published_at timestamptz NOT NULL,
  deadline_at timestamptz,
  related_issue_ids text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT topic_external_signals_kind_check CHECK (
    kind IN ('regjeringen_horing', 'stortinget_kalender', 'rss_headline')
  ),
  CONSTRAINT topic_external_signals_kind_external_id_unique UNIQUE (kind, external_id)
);

CREATE INDEX IF NOT EXISTS topic_external_signals_published_at_idx
  ON public.topic_external_signals (published_at DESC);

CREATE INDEX IF NOT EXISTS topic_external_signals_related_issue_ids_idx
  ON public.topic_external_signals USING GIN (related_issue_ids);

ALTER TABLE public.topic_external_signals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.topic_external_signals FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.topic_external_signals TO service_role;

COMMIT;