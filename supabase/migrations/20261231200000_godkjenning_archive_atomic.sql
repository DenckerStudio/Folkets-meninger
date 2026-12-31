BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.change_godkjenning_archive(
  p_type text, p_id text, p_restore boolean, p_expected_at timestamptz,
  p_reason text, p_title text, p_auto boolean, p_last_restored timestamptz
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  k text := p_type || ':' || p_id;
  source_table text := CASE p_type
    WHEN 'some-utkast' THEN 'publishing_some_drafts'
    WHEN 'nyhetsbrev-utkast' THEN 'publishing_newsletter_drafts'
  END;
  active public.godkjenning_queue_archive%ROWTYPE;
  draft_id uuid;
  state text;
  version_at timestamptz;
  marked_at timestamptz;
  changed uuid;
  stamp timestamptz;
BEGIN
  -- Serialize even when there is no active archive row yet.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(k, 0));
  SELECT * INTO active FROM public.godkjenning_queue_archive
    WHERE item_key = k AND restored_at IS NULL FOR UPDATE;
  IF p_restore AND active.id IS NULL THEN
    RAISE EXCEPTION 'archive missing' USING ERRCODE = 'PT404';
  END IF;
  IF (NOT p_restore AND active.id IS NOT NULL)
    OR (p_restore AND p_expected_at IS NOT NULL AND active.archived_at <> p_expected_at)
    OR (p_auto AND p_last_restored IS DISTINCT FROM (
      SELECT max(restored_at) FROM public.godkjenning_queue_archive WHERE item_key = k
    )) THEN
    RAISE EXCEPTION 'archive changed' USING ERRCODE = 'PT409';
  END IF;

  -- Only these two sources have a queue-owned workflow transition.
  IF source_table IS NOT NULL THEN
    draft_id := p_id::uuid;
    IF draft_id::text <> p_id THEN
      RAISE EXCEPTION 'invalid id' USING ERRCODE = '22023';
    END IF;
    EXECUTE format('SELECT workflow_status, updated_at, queue_archived_at
      FROM public.%I WHERE id = $1 FOR UPDATE', source_table)
      INTO state, version_at, marked_at USING draft_id;
    IF state IS NULL THEN
      RAISE EXCEPTION 'draft missing' USING ERRCODE = 'PT404';
    END IF;
    -- #622 wrote queue_archived_at separately from archived_at.
    IF (p_restore AND (state <> 'arkivert' OR marked_at IS NULL))
      OR (NOT p_restore AND (
        marked_at IS NOT NULL OR state NOT IN ('draft', 'scheduled', 'til_godkjenning')
        OR (p_auto AND (state = 'scheduled' OR p_expected_at IS NULL))
        OR (p_expected_at IS NOT NULL AND version_at IS DISTINCT FROM p_expected_at)
      )) THEN
      RAISE EXCEPTION 'draft changed' USING ERRCODE = 'PT409';
    END IF;
  END IF;

  stamp := clock_timestamp();
  IF p_restore THEN
    UPDATE public.godkjenning_queue_archive SET restored_at = stamp
      WHERE id = active.id AND restored_at IS NULL RETURNING id INTO changed;
  ELSE
    INSERT INTO public.godkjenning_queue_archive
      (item_key, content_type, content_id, archived_at, archived_reason, title_snapshot, auto_archived)
      VALUES (k, p_type, p_id, stamp, p_reason, p_title, p_auto) RETURNING id INTO changed;
  END IF;
  IF changed IS NULL THEN
    RAISE EXCEPTION 'archive write conflict' USING ERRCODE = 'PT409';
  END IF;

  IF source_table IS NOT NULL THEN
    EXECUTE format('UPDATE public.%I SET workflow_status = $2,
      queue_archived_at = $3, queue_archived_reason = $4
      WHERE id = $1 AND workflow_status = $5 AND updated_at = $6 RETURNING id', source_table)
      INTO draft_id USING draft_id, CASE WHEN p_restore THEN 'til_godkjenning' ELSE 'arkivert' END,
      CASE WHEN NOT p_restore THEN stamp END, CASE WHEN NOT p_restore THEN p_reason END,
      state, version_at;
    IF draft_id IS NULL THEN
      RAISE EXCEPTION 'draft write conflict' USING ERRCODE = 'PT409';
    END IF;
  END IF;
  RETURN changed;
END;
$$;

REVOKE ALL ON FUNCTION public.change_godkjenning_archive(text,text,boolean,timestamptz,text,text,boolean,timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_godkjenning_archive(text,text,boolean,timestamptz,text,text,boolean,timestamptz)
  TO service_role;
COMMIT;
