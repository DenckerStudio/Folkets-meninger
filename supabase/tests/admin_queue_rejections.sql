-- CI: admin-avvisning i kø — samme innhold holder avvisning, endret innhold kommer tilbake.

DO $$
DECLARE
  v_issue_id text := 'ci-queue-reject';
  v_result jsonb;
  v_fp text;
  v_rejected_at timestamptz;
  v_dismissed_at timestamptz;
BEGIN
  IF to_regclass('public.issue_translations') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'issue_translations'
        AND column_name = 'queue_rejected_at'
    ) THEN
    RAISE NOTICE 'queue_rejected_at mangler — hopper over admin_queue_rejections';
    RETURN;
  END IF;

  INSERT INTO public.stortinget_issues (id, title, summary, last_synced_at)
  VALUES (v_issue_id, 'CI avvisning i kø', 'Sammendrag', now())
  ON CONFLICT (id) DO NOTHING;

  SET LOCAL ROLE service_role;

  v_result := public.n8n_set_issue_translation(
    v_issue_id, 'nn', 'Same title', 'Same summary', 'ci-model', false
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'seed translation feilet: %', v_result;
  END IF;

  v_fp := public.issue_translation_content_fingerprint('Same title', 'Same summary');
  UPDATE public.issue_translations
  SET
    queue_rejected_at = now(),
    queue_rejected_fingerprint = v_fp,
    updated_at = now()
  WHERE issue_id = v_issue_id AND lang = 'nn';

  v_result := public.n8n_set_issue_translation(
    v_issue_id, 'nn', 'Same title', 'Same summary', 'ci-model', NULL::boolean
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 're-upsert same translation feilet: %', v_result;
  END IF;

  SELECT queue_rejected_at INTO v_rejected_at
  FROM public.issue_translations
  WHERE issue_id = v_issue_id AND lang = 'nn';

  IF v_rejected_at IS NULL THEN
    RAISE EXCEPTION 'samme oversettelsestekst skulle beholde queue_rejected_at';
  END IF;

  v_result := public.n8n_set_issue_translation(
    v_issue_id, 'nn', 'Changed title', 'Same summary', 'ci-model', NULL::boolean
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'changed translation feilet: %', v_result;
  END IF;

  SELECT queue_rejected_at INTO v_rejected_at
  FROM public.issue_translations
  WHERE issue_id = v_issue_id AND lang = 'nn';

  IF v_rejected_at IS NOT NULL THEN
    RAISE EXCEPTION 'endret oversettelsestekst skulle nullstille queue_rejected_at';
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'quality',
    true,
    'Kvalitetsproblem',
    true,
    'Nøytralitetsproblem',
    NULL::text[],
    NULL::text[],
    NULL::text,
    'ci-quality'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'seed content draft feilet: %', v_result;
  END IF;

  UPDATE public.issue_content_drafts
  SET review_dismissed_at = now(), updated_at = now()
  WHERE issue_id = v_issue_id;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'quality',
    true,
    'Kvalitetsproblem',
    true,
    'Nøytralitetsproblem',
    NULL::text[],
    NULL::text[],
    NULL::text,
    'ci-quality-resend'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 're-upsert same quality feilet: %', v_result;
  END IF;

  SELECT review_dismissed_at INTO v_dismissed_at
  FROM public.issue_content_drafts
  WHERE issue_id = v_issue_id;

  IF v_dismissed_at IS NULL THEN
    RAISE EXCEPTION 'samme kvalitet/nøytralitet skulle beholde review_dismissed_at';
  END IF;

  IF (
    SELECT quality_model
    FROM public.issue_content_drafts
    WHERE issue_id = v_issue_id
  ) <> 'ci-quality-resend' THEN
    RAISE EXCEPTION 'null parametre skulle fortsatt oppdatere quality_model ved quality-kind';
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'quality',
    true,
    'Nytt kvalitetsproblem',
    true,
    'Nøytralitetsproblem',
    NULL::text[],
    NULL::text[],
    NULL::text,
    'ci-quality-changed'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'changed quality feilet: %', v_result;
  END IF;

  SELECT review_dismissed_at INTO v_dismissed_at
  FROM public.issue_content_drafts
  WHERE issue_id = v_issue_id;

  IF v_dismissed_at IS NOT NULL THEN
    RAISE EXCEPTION 'endret quality_reason skulle nullstille review_dismissed_at';
  END IF;

  DELETE FROM public.issue_translations WHERE issue_id = v_issue_id;
  DELETE FROM public.issue_content_drafts WHERE issue_id = v_issue_id;

  RESET ROLE;

  DELETE FROM public.stortinget_issues WHERE id = v_issue_id;

  RAISE NOTICE 'admin_queue_rejections.sql: ok';
END;
$$;