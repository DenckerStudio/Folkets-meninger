-- Valgomat: kildebelagte partistandpunkt (FD-77, PR 1). Manuell apply på prod.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TYPE public.valgomat_party_position_kildetype AS ENUM (
  'votering',
  'innstilling_merknad',
  'program',
  'horingssvar'
);

CREATE TYPE public.valgomat_party_position_status AS ENUM (
  'utkast',
  'godkjent',
  'avvist'
);

CREATE TABLE IF NOT EXISTS public.valgomat_pastander (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stortinget_issue_id text NOT NULL REFERENCES public.stortinget_issues (id) ON DELETE CASCADE,
  tekst text NOT NULL,
  aktiv boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valgomat_pastander_tekst_not_empty CHECK (btrim(tekst) <> '')
);

CREATE INDEX IF NOT EXISTS valgomat_pastander_issue_aktiv_idx
  ON public.valgomat_pastander (stortinget_issue_id)
  WHERE aktiv;

CREATE TABLE IF NOT EXISTS public.valgomat_party_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parti_id text NOT NULL,
  pastand_id uuid NOT NULL REFERENCES public.valgomat_pastander (id) ON DELETE CASCADE,
  standpunkt_score smallint,
  standpunkt_unknown boolean NOT NULL DEFAULT false,
  kildetype public.valgomat_party_position_kildetype NOT NULL,
  kilde_url text NOT NULL,
  sitat text NOT NULL,
  kildedato date,
  konfidens numeric(4, 3) NOT NULL,
  status public.valgomat_party_position_status NOT NULL DEFAULT 'utkast',
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valgomat_party_positions_parti_id_not_empty CHECK (btrim(parti_id) <> ''),
  CONSTRAINT valgomat_party_positions_kilde_url_not_empty CHECK (btrim(kilde_url) <> ''),
  CONSTRAINT valgomat_party_positions_sitat_not_empty CHECK (btrim(sitat) <> ''),
  CONSTRAINT valgomat_party_positions_score_range CHECK (
    standpunkt_score IS NULL OR (standpunkt_score >= -2 AND standpunkt_score <= 2)
  ),
  CONSTRAINT valgomat_party_positions_standpunkt_shape CHECK (
    (standpunkt_unknown AND standpunkt_score IS NULL)
    OR ((NOT standpunkt_unknown) AND standpunkt_score IS NOT NULL)
  ),
  CONSTRAINT valgomat_party_positions_konfidens_range CHECK (
    konfidens >= 0 AND konfidens <= 1
  ),
  CONSTRAINT valgomat_party_positions_party_pastand_kilde_unique
    UNIQUE (parti_id, pastand_id, kilde_url)
);

CREATE INDEX IF NOT EXISTS valgomat_party_positions_pastand_idx
  ON public.valgomat_party_positions (pastand_id);

CREATE INDEX IF NOT EXISTS valgomat_party_positions_status_idx
  ON public.valgomat_party_positions (status);

CREATE OR REPLACE FUNCTION public.valgomat_party_position_source_weight(
  p_kildetype public.valgomat_party_position_kildetype
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public, pg_temp
AS $$
  SELECT CASE p_kildetype
    WHEN 'votering'::public.valgomat_party_position_kildetype THEN 1.0
    WHEN 'innstilling_merknad'::public.valgomat_party_position_kildetype THEN 0.75
    WHEN 'program'::public.valgomat_party_position_kildetype THEN 0.5
    WHEN 'horingssvar'::public.valgomat_party_position_kildetype THEN 0.5
  END;
$$;

COMMENT ON FUNCTION public.valgomat_party_position_source_weight(public.valgomat_party_position_kildetype) IS
  'Kildevekt for scoring (FD-77): votering 1.0, innstilling_merknad 0.75, program og høringssvar 0.5.';

REVOKE ALL ON TABLE public.valgomat_pastander FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.valgomat_party_positions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.valgomat_pastander TO service_role;
GRANT ALL ON TABLE public.valgomat_party_positions TO service_role;

ALTER TABLE public.valgomat_pastander ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.valgomat_party_positions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.valgomat_party_positions_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.valgomat_party_positions_set_updated_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS valgomat_pastander_updated_at ON public.valgomat_pastander;
CREATE TRIGGER valgomat_pastander_updated_at
  BEFORE UPDATE ON public.valgomat_pastander
  FOR EACH ROW
  EXECUTE FUNCTION public.valgomat_party_positions_set_updated_at();

DROP TRIGGER IF EXISTS valgomat_party_positions_updated_at ON public.valgomat_party_positions;
CREATE TRIGGER valgomat_party_positions_updated_at
  BEFORE UPDATE ON public.valgomat_party_positions
  FOR EACH ROW
  EXECUTE FUNCTION public.valgomat_party_positions_set_updated_at();

REVOKE ALL ON FUNCTION public.valgomat_party_position_source_weight(public.valgomat_party_position_kildetype)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valgomat_party_position_source_weight(public.valgomat_party_position_kildetype)
  TO service_role;

COMMIT;