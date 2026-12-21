-- Stortinget spørsmål & svar (n8n sync → public read, service_role write).

BEGIN;

CREATE TABLE IF NOT EXISTS public.stortinget_sporsmal (
  id bigint PRIMARY KEY,
  legacy_id bigint,
  sesjon_id text NOT NULL,
  sporsmal_type text NOT NULL,
  status text,
  title text NOT NULL,
  question_text text NOT NULL,
  begrunnelse text,
  answer_text text,
  followups jsonb NOT NULL DEFAULT '[]'::jsonb,
  referat_id text,
  sporsmal_fra_id text,
  sporsmal_fra_navn text,
  sporsmal_fra_parti text,
  sporsmal_til_id text,
  sporsmal_til_navn text,
  besvart_av_id text,
  besvart_av_navn text,
  besvart_av_tittel text,
  datert_dato timestamptz,
  besvart_dato timestamptz,
  emner jsonb NOT NULL DEFAULT '[]'::jsonb,
  related_issue_ids text[] NOT NULL DEFAULT '{}'::text[],
  synced_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('norwegian', coalesce(title, '')), 'A')
    || setweight(to_tsvector('norwegian', coalesce(question_text, '')), 'B')
    || setweight(to_tsvector('norwegian', coalesce(begrunnelse, '')), 'C')
    || setweight(to_tsvector('norwegian', coalesce(answer_text, '')), 'B')
  ) STORED,
  CONSTRAINT stortinget_sporsmal_sesjon_id_nonempty CHECK (char_length(btrim(sesjon_id)) > 0),
  CONSTRAINT stortinget_sporsmal_title_nonempty CHECK (char_length(btrim(title)) > 0),
  CONSTRAINT stortinget_sporsmal_question_text_nonempty CHECK (char_length(btrim(question_text)) > 0),
  CONSTRAINT stortinget_sporsmal_type_check CHECK (
    sporsmal_type IN ('skriftlig', 'sporretime', 'interpellasjon')
  ),
  CONSTRAINT stortinget_sporsmal_followups_is_array CHECK (jsonb_typeof(followups) = 'array'),
  CONSTRAINT stortinget_sporsmal_emner_is_array CHECK (jsonb_typeof(emner) = 'array')
);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_sporsmal_fra_id_idx
  ON public.stortinget_sporsmal (sporsmal_fra_id);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_besvart_av_id_idx
  ON public.stortinget_sporsmal (besvart_av_id);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_sesjon_id_idx
  ON public.stortinget_sporsmal (sesjon_id);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_sporsmal_type_idx
  ON public.stortinget_sporsmal (sporsmal_type);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_datert_dato_idx
  ON public.stortinget_sporsmal (datert_dato DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_emner_gin_idx
  ON public.stortinget_sporsmal USING gin (emner);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_related_issue_ids_gin_idx
  ON public.stortinget_sporsmal USING gin (related_issue_ids);

CREATE INDEX IF NOT EXISTS stortinget_sporsmal_search_tsv_idx
  ON public.stortinget_sporsmal USING gin (search_tsv);

ALTER TABLE public.stortinget_sporsmal ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.stortinget_sporsmal FROM PUBLIC;
REVOKE ALL ON TABLE public.stortinget_sporsmal FROM anon;
REVOKE ALL ON TABLE public.stortinget_sporsmal FROM authenticated;

GRANT SELECT ON TABLE public.stortinget_sporsmal TO anon;
GRANT SELECT ON TABLE public.stortinget_sporsmal TO authenticated;
GRANT ALL ON TABLE public.stortinget_sporsmal TO service_role;

DROP POLICY IF EXISTS stortinget_sporsmal_public_read ON public.stortinget_sporsmal;
CREATE POLICY stortinget_sporsmal_public_read
  ON public.stortinget_sporsmal
  FOR SELECT
  TO anon, authenticated
  USING (id IS NOT NULL);

COMMIT;