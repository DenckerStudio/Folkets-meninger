-- Rediger og avpubliser publiserte changelog-oppføringer; ingest rører ikke avpubliserte rader.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.app_changelog_entries
  ADD COLUMN IF NOT EXISTS unpublished_at timestamptz;

CREATE OR REPLACE FUNCTION public.ingest_pr_app_future(
  p_pr_number int,
  p_pr_title text,
  p_merged_at timestamptz,
  p_changelog_title text DEFAULT NULL,
  p_changelog_body text DEFAULT NULL,
  p_roadmap_slugs text[] DEFAULT '{}',
  p_roadmap_status text DEFAULT 'done',
  p_publish boolean DEFAULT false,
  p_source text DEFAULT 'pr_field',
  p_review_note text DEFAULT NULL,
  p_pr_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_key text := 'pr:' || p_pr_number::text;
  v_title text := nullif(btrim(coalesce(p_changelog_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_changelog_body, '')), '');
  v_status text := lower(btrim(coalesce(p_roadmap_status, 'done')));
  v_source text := lower(btrim(coalesce(p_source, 'pr_field')));
  v_note text := nullif(btrim(coalesce(p_review_note, '')), '');
  v_pr_url text := nullif(btrim(coalesce(p_pr_url, '')), '');
  v_changelog_id uuid;
  v_changelog_action text := 'skipped';
  v_existing public.app_changelog_entries%ROWTYPE;
  v_slug text;
  v_row public.app_roadmap_items%ROWTYPE;
  v_prev_status text;
  v_applied_status text;
  v_status_blocked boolean;
  v_roadmap jsonb := '[]'::jsonb;
BEGIN
  IF p_pr_number IS NULL OR p_pr_number < 1 THEN
    RAISE EXCEPTION 'Invalid PR number' USING ERRCODE = '22023';
  END IF;

  IF v_status NOT IN ('planned', 'in_progress', 'done') THEN
    RAISE EXCEPTION 'Invalid roadmap status' USING ERRCODE = '22023';
  END IF;

  IF v_source NOT IN ('pr_field', 'ai') THEN
    RAISE EXCEPTION 'Invalid ingest source' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('ingest_pr_app_future:' || p_pr_number::text));

  IF v_body IS NULL OR v_title IS NULL THEN
    v_changelog_action := 'skipped';
  ELSE
    IF char_length(v_title) < 4 OR char_length(v_title) > 80 THEN
      RAISE EXCEPTION 'Title must be between 4 and 80 characters' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_body) < 10 OR char_length(v_body) > 2000 THEN
      RAISE EXCEPTION 'Body must be between 10 and 2000 characters' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_existing
    FROM public.app_changelog_entries e
    WHERE e.created_by IS NULL
      AND e.idempotency_key = v_key
    FOR UPDATE;

    IF FOUND THEN
      IF v_existing.publication_status = 'published' THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSIF v_existing.publication_status IN ('merged', 'discarded') THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSIF v_existing.unpublished_at IS NOT NULL THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSIF v_existing.admin_edited_at IS NOT NULL THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSIF v_existing.title = v_title
        AND v_existing.body = v_body
        AND v_existing.publication_status IN ('draft', 'postponed')
        AND coalesce(v_existing.ingest_source, '') = v_source
        AND coalesce(v_existing.review_note, '') = coalesce(v_note, '')
        AND coalesce(v_existing.pr_url, '') = coalesce(v_pr_url, '')
        AND coalesce(v_existing.source_pr, 0) = p_pr_number
        AND v_existing.source_pr_merged_at IS NOT DISTINCT FROM p_merged_at
      THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSE
        UPDATE public.app_changelog_entries
        SET
          title = v_title,
          body = v_body,
          source_pr = p_pr_number,
          source_pr_merged_at = p_merged_at,
          ingest_source = v_source,
          review_note = v_note,
          pr_url = v_pr_url,
          publication_status = CASE
            WHEN v_existing.publication_status = 'postponed' THEN 'postponed'
            ELSE 'draft'
          END,
          published_at = NULL,
          postponed_until = CASE
            WHEN v_existing.publication_status = 'postponed' THEN v_existing.postponed_until
            ELSE NULL
          END
        WHERE id = v_existing.id
        RETURNING id INTO v_changelog_id;
        v_changelog_action := 'updated';
      END IF;
    ELSE
      INSERT INTO public.app_changelog_entries (
        title,
        body,
        created_by,
        publication_status,
        published_at,
        idempotency_key,
        source_pr,
        source_pr_merged_at,
        ingest_source,
        review_note,
        pr_url
      )
      VALUES (
        v_title,
        v_body,
        NULL,
        'draft',
        NULL,
        v_key,
        p_pr_number,
        p_merged_at,
        v_source,
        v_note,
        v_pr_url
      )
      RETURNING id INTO v_changelog_id;
      v_changelog_action := 'created';
    END IF;
  END IF;

  IF p_roadmap_slugs IS NOT NULL AND array_length(p_roadmap_slugs, 1) IS NOT NULL THEN
    FOREACH v_slug IN ARRAY p_roadmap_slugs LOOP
      v_slug := lower(btrim(coalesce(v_slug, '')));
      IF v_slug = '' THEN
        RAISE EXCEPTION 'Empty roadmap slug' USING ERRCODE = '22023';
      END IF;
      IF v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
        RAISE EXCEPTION 'Invalid roadmap slug: %', v_slug USING ERRCODE = '22023';
      END IF;

      SELECT * INTO v_row
      FROM public.app_roadmap_items i
      WHERE i.slug = v_slug
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Unknown roadmap slug: %', v_slug USING ERRCODE = '22023';
      END IF;

      v_prev_status := v_row.status;
      v_applied_status := v_status;
      v_status_blocked := false;

      IF public.app_roadmap_status_rank(v_prev_status) > public.app_roadmap_status_rank(v_applied_status) THEN
        v_applied_status := v_prev_status;
        v_status_blocked := true;
      ELSE
        IF v_row.status IS DISTINCT FROM v_applied_status THEN
          UPDATE public.app_roadmap_items
          SET status = v_applied_status
          WHERE id = v_row.id;
        END IF;
      END IF;

      v_roadmap := v_roadmap || jsonb_build_array(
        jsonb_build_object(
          'slug', v_slug,
          'found', true,
          'previous_status', v_prev_status,
          'status', v_applied_status,
          'status_blocked', v_status_blocked
        )
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'changelog', jsonb_build_object('id', v_changelog_id, 'action', v_changelog_action),
    'roadmap', v_roadmap
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.ingest_pr_app_future(
  int, text, timestamptz, text, text, text[], text, boolean, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_pr_app_future(
  int, text, timestamptz, text, text, text[], text, boolean, text, text, text
) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_list_published_app_changelog_entries(p_admin_user_id uuid)
RETURNS TABLE (
  id uuid,
  title text,
  body text,
  published_at timestamptz,
  created_at timestamptz,
  publication_status text,
  source_pr integer,
  source_pr_numbers integer[],
  source_pr_merged_at timestamptz,
  ingest_source text,
  review_note text,
  pr_url text,
  admin_edited_at timestamptz,
  postponed_until timestamptz,
  unpublished_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
BEGIN
  PERFORM public.require_admin_user_id(p_admin_user_id);

  RETURN QUERY
  SELECT
    e.id,
    e.title,
    e.body,
    e.published_at,
    e.created_at,
    e.publication_status,
    e.source_pr,
    e.source_pr_numbers,
    e.source_pr_merged_at,
    e.ingest_source,
    e.review_note,
    e.pr_url,
    e.admin_edited_at,
    e.postponed_until,
    e.unpublished_at
  FROM public.app_changelog_entries e
  WHERE e.publication_status = 'published'
    AND e.published_at IS NOT NULL
  ORDER BY e.published_at DESC, e.created_at DESC
  LIMIT 200;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_published_app_changelog_entries(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_published_app_changelog_entries(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_edit_published_app_changelog_entry(
  p_admin_user_id uuid,
  p_entry_id uuid,
  p_title text,
  p_body text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_row public.app_changelog_entries%ROWTYPE;
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_published_at timestamptz;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  PERFORM public.ensure_public_user(v_actor);

  SELECT * INTO v_row FROM public.app_changelog_entries WHERE id = p_entry_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Changelog entry not found';
  END IF;
  IF v_row.publication_status <> 'published' OR v_row.published_at IS NULL THEN
    RAISE EXCEPTION 'Only published changelog entries can be edited with this action';
  END IF;

  IF char_length(v_title) < 4 OR char_length(v_title) > 80 THEN
    RAISE EXCEPTION 'Title must be between 4 and 80 characters';
  END IF;
  IF char_length(v_body) < 10 OR char_length(v_body) > 2000 THEN
    RAISE EXCEPTION 'Body must be between 10 and 2000 characters';
  END IF;

  v_published_at := v_row.published_at;

  UPDATE public.app_changelog_entries
  SET
    title = v_title,
    body = v_body,
    published_at = v_published_at,
    publication_status = 'published',
    updated_by = v_actor,
    admin_edited_at = now()
  WHERE id = p_entry_id;

  RETURN p_entry_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_edit_published_app_changelog_entry(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_edit_published_app_changelog_entry(uuid, uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_unpublish_app_changelog_entry(
  p_admin_user_id uuid,
  p_entry_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_row public.app_changelog_entries%ROWTYPE;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  PERFORM public.ensure_public_user(v_actor);

  SELECT * INTO v_row FROM public.app_changelog_entries WHERE id = p_entry_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Changelog entry not found';
  END IF;
  IF v_row.publication_status <> 'published' OR v_row.published_at IS NULL THEN
    RAISE EXCEPTION 'Only published changelog entries can be unpublished';
  END IF;

  UPDATE public.app_changelog_entries
  SET
    publication_status = 'draft',
    published_at = NULL,
    postponed_until = NULL,
    unpublished_at = now(),
    updated_by = v_actor,
    admin_edited_at = now()
  WHERE id = p_entry_id;

  RETURN p_entry_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_unpublish_app_changelog_entry(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unpublish_app_changelog_entry(uuid, uuid) TO service_role;

-- Gjenpublisering via eksisterende admin_publish skal fjerne avpubliseringslås.
CREATE OR REPLACE FUNCTION public.admin_publish_app_changelog_entry(
  p_admin_user_id uuid,
  p_entry_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_row public.app_changelog_entries%ROWTYPE;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);
  PERFORM public.ensure_public_user(v_actor);

  SELECT * INTO v_row FROM public.app_changelog_entries WHERE id = p_entry_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Changelog entry not found';
  END IF;
  IF v_row.publication_status NOT IN ('draft', 'postponed') THEN
    RAISE EXCEPTION 'Only unpublished changelog entries can be published';
  END IF;

  UPDATE public.app_changelog_entries
  SET
    publication_status = 'published',
    published_at = now(),
    postponed_until = NULL,
    unpublished_at = NULL,
    updated_by = v_actor,
    admin_edited_at = now()
  WHERE id = p_entry_id;

  RETURN p_entry_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_publish_app_changelog_entry(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_publish_app_changelog_entry(uuid, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;