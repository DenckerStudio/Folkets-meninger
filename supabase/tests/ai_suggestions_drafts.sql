-- CI: n8n GPU-forslag (site_feedback, issue_content_drafts, issue_translations).

DO $$
DECLARE
  v_has_execute boolean;
  v_feedback_id uuid;
  v_issue_id text := '991234';
  v_topic_issue text := 'research-topic:ci-aisug';
  v_result jsonb;
BEGIN
  IF to_regclass('public.site_feedback') IS NULL THEN
    RAISE NOTICE 'site_feedback mangler — hopper over ai_suggestions_drafts';
    RETURN;
  END IF;

  IF to_regclass('public.issue_content_drafts') IS NULL THEN
    RAISE NOTICE 'issue_content_drafts mangler — hopper over';
    RETURN;
  END IF;

  SELECT has_function_privilege(
    'anon',
    'public.n8n_set_feedback_suggestion(uuid, text, uuid, boolean, boolean, text)',
    'EXECUTE'
  ) INTO v_has_execute;
  IF v_has_execute THEN
    RAISE EXCEPTION 'anon skal ikke ha EXECUTE på n8n_set_feedback_suggestion';
  END IF;

  SELECT has_function_privilege(
    'service_role',
    'public.n8n_set_issue_content_draft(text, text, boolean, text, boolean, text, text[], text[], text, text, boolean, boolean, boolean)',
    'EXECUTE'
  ) INTO v_has_execute;
  IF NOT v_has_execute THEN
    RAISE EXCEPTION 'service_role mangler EXECUTE på n8n_set_issue_content_draft';
  END IF;

  SELECT has_function_privilege(
    'service_role',
    'public.n8n_set_issue_translation(text, text, text, text, text, boolean)',
    'EXECUTE'
  ) INTO v_has_execute;
  IF NOT v_has_execute THEN
    RAISE EXCEPTION 'service_role mangler EXECUTE på n8n_set_issue_translation';
  END IF;

  INSERT INTO public.stortinget_issues (id, title, summary, last_synced_at)
  VALUES (v_issue_id, 'CI sak ai forslag', 'Sammendrag', now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.stortinget_issues (id, title, summary, last_synced_at)
  VALUES (v_topic_issue, 'CI research sak', 'Sammendrag', now())
  ON CONFLICT (id) DO NOTHING;

  SET LOCAL ROLE service_role;

  INSERT INTO public.site_feedback (email, category, message, status)
  VALUES ('ci-aisug@example.com', 'annet', 'CI forslag test', 'ny')
  RETURNING id INTO v_feedback_id;

  v_result := public.n8n_set_feedback_suggestion(
    v_feedback_id, 'ugyldig-kat', NULL, false, true, 'test-model'
  );
  IF coalesce(v_result ->> 'ok', 'true') = 'true' THEN
    RAISE EXCEPTION 'ugyldig suggested_category skulle feile';
  END IF;

  v_result := public.n8n_set_feedback_suggestion(
    v_feedback_id, 'feil', NULL, false, true, 'test-model'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'feedback suggestion feilet: %', v_result;
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    'missing-issue',
    'quality',
    true,
    'x',
    false,
    NULL::text,
    NULL::text[],
    NULL::text[],
    NULL::text,
    'm'
  );
  IF coalesce(v_result ->> 'ok', 'true') = 'true' THEN
    RAISE EXCEPTION 'manglende sak skulle feile';
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'nope',
    true,
    'x',
    false,
    NULL::text,
    NULL::text[],
    NULL::text[],
    NULL::text,
    'm'
  );
  IF coalesce(v_result ->> 'error', '') <> 'invalid_kind' THEN
    RAISE EXCEPTION 'ugyldig kind skulle feile, fikk %', v_result;
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'quality',
    true,
    'Mangler kilder',
    false,
    NULL::text,
    NULL::text[],
    NULL::text[],
    NULL::text,
    'gemma-quality'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'quality draft feilet: %', v_result;
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'tags',
    NULL::boolean,
    NULL::text,
    NULL::boolean,
    NULL::text,
    ARRAY['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']::text[],
    NULL::text[],
    NULL::text,
    'gemma-tags'
  );
  IF coalesce(v_result ->> 'error', '') <> 'too_many_tags' THEN
    RAISE EXCEPTION 'for mange tags skulle feile, fikk %', v_result;
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'tags',
    NULL::boolean,
    NULL::text,
    NULL::boolean,
    NULL::text,
    ARRAY['energi', 'klima']::text[],
    ARRAY[v_issue_id]::text[],
    NULL::text,
    'gemma-tags'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'tags draft feilet: %', v_result;
  END IF;

  IF (SELECT quality_reason FROM public.issue_content_drafts WHERE issue_id = v_issue_id)
    IS DISTINCT FROM 'Mangler kilder' THEN
    RAISE EXCEPTION 'tags-kind skulle ikke overskrive quality_reason';
  END IF;

  IF (SELECT tags_model FROM public.issue_content_drafts WHERE issue_id = v_issue_id) <> 'gemma-tags' THEN
    RAISE EXCEPTION 'tags_model mangler';
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'seo',
    NULL::boolean,
    NULL::text,
    NULL::boolean,
    NULL::text,
    NULL::text[],
    NULL::text[],
    'Kort SEO for CI-testen.',
    'gemma-seo'
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'seo draft feilet: %', v_result;
  END IF;

  BEGIN
    PERFORM public.n8n_set_issue_translation(
      v_topic_issue, 'en', 'Title', 'Summary', 'gemma'
    );
    RAISE EXCEPTION 'en som p_lang skulle raise exception';
  EXCEPTION
    WHEN raise_exception THEN
      NULL;
  END;

  v_result := public.n8n_set_issue_translation(
    v_topic_issue, 'nn', 'Tittel nn', 'Samandrag', 'gemma', true
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'issue_translation nn feilet: %', v_result;
  END IF;

  IF (
    SELECT published
    FROM public.issue_translations
    WHERE issue_id = v_topic_issue AND lang = 'nn'
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'nn oversettelse skulle være published=true';
  END IF;

  v_result := public.n8n_set_issue_translation(
    v_topic_issue, 'nn', 'Oppdatert nn', 'Samandrag', 'gemma', NULL::boolean
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'issue_translation nn upsert feilet: %', v_result;
  END IF;

  IF (
    SELECT published
    FROM public.issue_translations
    WHERE issue_id = v_topic_issue AND lang = 'nn'
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'published skulle være uendret (true) ved p_published NULL';
  END IF;

  v_result := public.n8n_set_issue_content_draft(
    v_issue_id,
    'quality',
    true,
    NULL::text,
    false,
    'Skal fjernes',
    NULL::text[],
    NULL::text[],
    NULL::text,
    'gemma-quality',
    true,
    true,
    true
  );
  IF coalesce((v_result ->> 'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'quality draft med clear_reasons/clear_seo feilet: %', v_result;
  END IF;

  IF (
    SELECT quality_reason
    FROM public.issue_content_drafts
    WHERE issue_id = v_issue_id
  ) IS NOT NULL THEN
    RAISE EXCEPTION 'p_clear_reasons skulle nullstille quality_reason';
  END IF;

  IF (
    SELECT published
    FROM public.issue_content_drafts
    WHERE issue_id = v_issue_id
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'p_published=true skulle sette draft published';
  END IF;

  IF (
    SELECT seo_description
    FROM public.issue_content_drafts
    WHERE issue_id = v_issue_id
  ) IS NOT NULL THEN
    RAISE EXCEPTION 'p_clear_seo skulle nullstille seo_description';
  END IF;

  DELETE FROM public.issue_translations WHERE issue_id = v_topic_issue;
  DELETE FROM public.issue_content_drafts WHERE issue_id = v_issue_id;

  RESET ROLE;

  DELETE FROM public.site_feedback WHERE id = v_feedback_id;
  DELETE FROM public.stortinget_issues WHERE id IN (v_issue_id, v_topic_issue);

  RAISE NOTICE 'ai_suggestions_drafts.sql: ok';
END;
$$;