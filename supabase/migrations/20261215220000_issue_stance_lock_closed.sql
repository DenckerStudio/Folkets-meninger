-- Lock issue_stances when sak or related høring is avsluttet (vedtatt, behandlet, frist utløpt).

BEGIN;

CREATE OR REPLACE FUNCTION public.is_issue_stance_locked(p_issue_id text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_issue_locked boolean;
  v_hearing_locked boolean := false;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.stortinget_issues i
    WHERE i.id = p_issue_id
      AND (
        i.status = 'closed'
        OR i.ferdigbehandlet IS TRUE
        OR (i.voting_closes_at IS NOT NULL AND i.voting_closes_at <= now())
      )
  )
  INTO v_issue_locked;

  IF to_regclass('public.stortinget_hearings') IS NOT NULL THEN
    SELECT (
      EXISTS (
        SELECT 1
        FROM public.stortinget_hearings h
        WHERE p_issue_id = ANY (h.related_issue_ids)
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.stortinget_hearings h
        WHERE p_issue_id = ANY (h.related_issue_ids)
          AND h.horing_status IS DISTINCT FROM 'Avlyst'
          AND (
            (
              h.horing_status = 'Aktiv'
              AND (h.innspillsfrist IS NULL OR h.innspillsfrist > now())
            )
            OR (
              h.horing_status = 'Planlagt'
              AND h.innspillsfrist IS NOT NULL
              AND h.innspillsfrist > now()
            )
            OR h.status_kind = 'open'
            OR (
              h.status_kind = 'planned'
              AND h.innspillsfrist IS NOT NULL
              AND h.innspillsfrist > now()
            )
          )
      )
    )
    INTO v_hearing_locked;
  END IF;

  RETURN v_issue_locked OR v_hearing_locked;
END;
$$;

CREATE OR REPLACE FUNCTION public.issue_stances_reject_when_locked()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_issue_stance_locked(NEW.stortinget_issue_id) THEN
    RAISE EXCEPTION 'stance_locked'
      USING ERRCODE = 'P0001',
            MESSAGE = 'Saken er avsluttet – du kan ikke endre holdningen.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS issue_stances_reject_when_locked ON public.issue_stances;
CREATE TRIGGER issue_stances_reject_when_locked
  BEFORE INSERT OR UPDATE ON public.issue_stances
  FOR EACH ROW
  EXECUTE FUNCTION public.issue_stances_reject_when_locked();

CREATE OR REPLACE FUNCTION public.set_issue_stance(
  p_user_id uuid,
  p_issue_id text,
  p_stance text,
  p_title text DEFAULT NULL,
  p_summary text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.assert_rpc_caller_is_user(p_user_id);
  IF p_stance NOT IN ('enig', 'uenig', 'ikke_interessert') THEN
    RAISE EXCEPTION 'invalid stance: %', p_stance;
  END IF;

  IF public.is_issue_stance_locked(p_issue_id) THEN
    RAISE EXCEPTION 'stance_locked'
      USING ERRCODE = 'P0001',
            MESSAGE = 'Saken er avsluttet – du kan ikke endre holdningen.';
  END IF;

  INSERT INTO public.stortinget_issues (id, title, summary, last_synced_at)
  VALUES (p_issue_id, p_title, p_summary, now())
  ON CONFLICT (id) DO UPDATE SET
    title = COALESCE(EXCLUDED.title, public.stortinget_issues.title),
    summary = COALESCE(EXCLUDED.summary, public.stortinget_issues.summary),
    last_synced_at = now();

  INSERT INTO public.issue_stances (user_id, stortinget_issue_id, stance, updated_at)
  VALUES (p_user_id, p_issue_id, p_stance, now())
  ON CONFLICT (user_id, stortinget_issue_id) DO UPDATE SET
    stance = EXCLUDED.stance,
    updated_at = now();

  RETURN jsonb_build_object(
    'stance', p_stance,
    'updated_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_issue_stance_locked(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_issue_stance_locked(text) TO service_role;

REVOKE ALL ON FUNCTION public.issue_stances_reject_when_locked() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_stances_reject_when_locked() TO service_role;

REVOKE ALL ON FUNCTION public.set_issue_stance(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_issue_stance(uuid, text, text, text, text) TO service_role;

COMMIT;