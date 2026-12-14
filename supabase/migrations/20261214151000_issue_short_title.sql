-- Kort bokmålstittel (n8n) for saksside og fanetittel. Manuel apply: Coolify Expert (backup, dry-run, GO).
-- Generering i n8n kommer i egen oppgave; denne migrasjonen kun kolonne + skrive-RPC.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.stortinget_issues
  ADD COLUMN IF NOT EXISTS short_title text,
  ADD COLUMN IF NOT EXISTS short_title_generated_at timestamptz;

ALTER TABLE public.stortinget_issues
  DROP CONSTRAINT IF EXISTS stortinget_issues_short_title_length_check;

ALTER TABLE public.stortinget_issues
  ADD CONSTRAINT stortinget_issues_short_title_length_check
  CHECK (short_title IS NULL OR char_length(short_title) <= 90);

COMMENT ON COLUMN public.stortinget_issues.short_title IS
  'Kort bokmålstittel for visning (n8n); offisiell Stortinget-tittel beholdes i title/detail_json.';

COMMENT ON COLUMN public.stortinget_issues.short_title_generated_at IS
  'Sist n8n skrev short_title via n8n_set_issue_short_title.';

GRANT SELECT (short_title, short_title_generated_at) ON TABLE public.stortinget_issues TO anon, authenticated;
GRANT SELECT (short_title, short_title_generated_at) ON TABLE public.stortinget_issues TO service_role;

-- ---------------------------------------------------------------------------
-- n8n_set_issue_short_title — skriv kort tittel (service_role only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.n8n_set_issue_short_title(
  p_issue_id text,
  p_short_title text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_issue_id text;
  v_short text;
  v_rows int;
BEGIN
  v_issue_id := nullif(btrim(coalesce(p_issue_id, '')), '');
  IF v_issue_id IS NULL OR v_issue_id !~ '^\d{4,10}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_issue_id');
  END IF;

  v_short := nullif(btrim(coalesce(p_short_title, '')), '');
  IF v_short IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'empty_short_title');
  END IF;

  IF char_length(v_short) > 90 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'short_title_too_long');
  END IF;

  UPDATE public.stortinget_issues
  SET
    short_title = v_short,
    short_title_generated_at = now()
  WHERE id = v_issue_id;

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found', 'issue_id', v_issue_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'issue_id', v_issue_id, 'short_title', v_short);
END;
$function$;

REVOKE ALL ON FUNCTION public.n8n_set_issue_short_title(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_set_issue_short_title(text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;