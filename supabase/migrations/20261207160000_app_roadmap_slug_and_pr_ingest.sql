-- Veikart-slug + service_role-RPC for PR-merge ingest (Appens fremtid).

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- Slug helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.app_roadmap_base_slug(p_title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              lower(btrim(coalesce(p_title, ''))),
              '[æ]', 'ae', 'g'
            ),
            '[ø]', 'o', 'g'
          ),
          '[å]', 'a', 'g'
        ),
        '[^a-z0-9]+',
        '-',
        'g'
      ),
      '(^-+|-+$)',
      '',
      'g'
    ),
    ''
  );
$function$;

CREATE OR REPLACE FUNCTION public.app_roadmap_allocate_slug(p_title text, p_exclude_id uuid DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_known text;
  v_base text;
  v_candidate text;
  v_suffix int := 2;
BEGIN
  v_known := CASE btrim(coalesce(p_title, ''))
    WHEN 'Valgomat med partisammenligning' THEN 'valgomat'
    WHEN 'Sporing av valgløfter' THEN 'valglofter'
    WHEN 'Lokale saker fra kommune og fylke' THEN 'lokale-saker'
    WHEN 'Åpen innsikt når nok anonyme stemmer er samlet' THEN 'apen-innsikt'
    ELSE NULL
  END;

  v_base := coalesce(v_known, public.app_roadmap_base_slug(p_title));
  IF v_base IS NULL OR v_base = '' THEN
    v_base := 'punkt';
  END IF;

  v_candidate := v_base;
  WHILE EXISTS (
    SELECT 1
    FROM public.app_roadmap_items i
    WHERE i.slug = v_candidate
      AND (p_exclude_id IS NULL OR i.id <> p_exclude_id)
  ) LOOP
    v_candidate := v_base || '-' || v_suffix::text;
    v_suffix := v_suffix + 1;
  END LOOP;

  RETURN v_candidate;
END;
$function$;

ALTER TABLE public.app_roadmap_items
  ADD COLUMN IF NOT EXISTS slug text;

UPDATE public.app_roadmap_items AS i
SET slug = public.app_roadmap_allocate_slug(i.title, i.id)
WHERE i.slug IS NULL;

ALTER TABLE public.app_roadmap_items
  DROP CONSTRAINT IF EXISTS app_roadmap_items_slug_check;

ALTER TABLE public.app_roadmap_items
  ADD CONSTRAINT app_roadmap_items_slug_check
  CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');

CREATE UNIQUE INDEX IF NOT EXISTS app_roadmap_items_slug_uidx
  ON public.app_roadmap_items (slug);

ALTER TABLE public.app_roadmap_items
  ALTER COLUMN slug SET NOT NULL;

CREATE OR REPLACE FUNCTION public.app_roadmap_items_set_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    NEW.slug := public.app_roadmap_allocate_slug(NEW.title, NEW.id);
  ELSE
    NEW.slug := lower(btrim(NEW.slug));
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS app_roadmap_items_set_slug_trg ON public.app_roadmap_items;
CREATE TRIGGER app_roadmap_items_set_slug_trg
  BEFORE INSERT OR UPDATE OF title, slug ON public.app_roadmap_items
  FOR EACH ROW
  EXECUTE FUNCTION public.app_roadmap_items_set_slug();

-- ---------------------------------------------------------------------------
-- Changelog: source PR + system idempotency
-- ---------------------------------------------------------------------------

ALTER TABLE public.app_changelog_entries
  ADD COLUMN IF NOT EXISTS source_pr integer;

CREATE UNIQUE INDEX IF NOT EXISTS app_changelog_entries_system_idempotency_uidx
  ON public.app_changelog_entries (idempotency_key)
  WHERE created_by IS NULL AND idempotency_key IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Roadmap admin create + list (slug)
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.create_app_roadmap_item(uuid, text, text, text, integer);

CREATE OR REPLACE FUNCTION public.create_app_roadmap_item(
  p_admin_user_id uuid,
  p_title text,
  p_body text,
  p_status text,
  p_sort_order integer DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $function$
DECLARE
  v_id uuid;
  v_actor uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_status text := btrim(coalesce(p_status, ''));
  v_sort integer := coalesce(p_sort_order, 0);
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);

  IF char_length(v_title) < 4 OR char_length(v_title) > 80 THEN
    RAISE EXCEPTION 'Title must be between 4 and 80 characters';
  END IF;
  IF char_length(v_body) < 10 OR char_length(v_body) > 1000 THEN
    RAISE EXCEPTION 'Body must be between 10 and 1000 characters';
  END IF;
  IF v_status NOT IN ('planned', 'in_progress', 'done') THEN
    RAISE EXCEPTION 'Invalid roadmap status';
  END IF;
  IF v_sort < 0 OR v_sort > 9999 THEN
    RAISE EXCEPTION 'Invalid sort order';
  END IF;

  INSERT INTO public.app_roadmap_items (title, body, status, sort_order, created_by)
  VALUES (v_title, v_body, v_status, v_sort, v_actor)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_app_roadmap_item(uuid, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_app_roadmap_item(uuid, text, text, text, integer) TO service_role;

DROP FUNCTION IF EXISTS public.list_app_roadmap_items();

CREATE OR REPLACE FUNCTION public.list_app_roadmap_items()
RETURNS TABLE (
  id uuid,
  title text,
  body text,
  status text,
  sort_order integer,
  slug text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT i.id, i.title, i.body, i.status, i.sort_order, i.slug, i.created_at
  FROM public.app_roadmap_items i
  ORDER BY
    CASE i.status
      WHEN 'in_progress' THEN 0
      WHEN 'planned' THEN 1
      ELSE 2
    END,
    i.sort_order,
    i.created_at DESC
  LIMIT 100;
$function$;

REVOKE ALL ON FUNCTION public.list_app_roadmap_items() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_app_roadmap_items() TO service_role;

-- ---------------------------------------------------------------------------
-- PR merge ingest (service_role only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.ingest_pr_app_future(
  p_pr_number int,
  p_pr_title text,
  p_merged_at timestamptz,
  p_changelog_title text DEFAULT NULL,
  p_changelog_body text DEFAULT NULL,
  p_roadmap_slugs text[] DEFAULT '{}',
  p_roadmap_status text DEFAULT 'done',
  p_publish boolean DEFAULT true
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
  v_changelog_id uuid;
  v_changelog_action text := 'skipped';
  v_existing public.app_changelog_entries%ROWTYPE;
  v_published_at timestamptz;
  v_slug text;
  v_row public.app_roadmap_items%ROWTYPE;
  v_prev_status text;
  v_roadmap jsonb := '[]'::jsonb;
BEGIN
  IF p_pr_number IS NULL OR p_pr_number < 1 THEN
    RAISE EXCEPTION 'Invalid PR number';
  END IF;

  IF v_status NOT IN ('planned', 'in_progress', 'done') THEN
    RAISE EXCEPTION 'Invalid roadmap status';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('ingest_pr_app_future:' || p_pr_number::text));

  -- Changelog
  IF v_body IS NULL OR v_title IS NULL THEN
    v_changelog_action := 'skipped';
  ELSE
    IF char_length(v_title) < 4 OR char_length(v_title) > 80 THEN
      RAISE EXCEPTION 'Title must be between 4 and 80 characters';
    END IF;
    IF char_length(v_body) < 10 OR char_length(v_body) > 2000 THEN
      RAISE EXCEPTION 'Body must be between 10 and 2000 characters';
    END IF;

    SELECT * INTO v_existing
    FROM public.app_changelog_entries e
    WHERE e.created_by IS NULL
      AND e.idempotency_key = v_key
    FOR UPDATE;

    IF FOUND THEN
      IF v_existing.title = v_title AND v_existing.body = v_body THEN
        v_changelog_id := v_existing.id;
        v_changelog_action := 'unchanged';
      ELSE
        v_published_at := CASE
          WHEN coalesce(p_publish, true) THEN coalesce(v_existing.published_at, p_merged_at, now())
          ELSE NULL
        END;
        UPDATE public.app_changelog_entries
        SET
          title = v_title,
          body = v_body,
          source_pr = p_pr_number,
          publication_status = CASE WHEN coalesce(p_publish, true) THEN 'published' ELSE 'draft' END,
          published_at = v_published_at
        WHERE id = v_existing.id
        RETURNING id INTO v_changelog_id;
        v_changelog_action := 'updated';
      END IF;
    ELSE
      v_published_at := CASE WHEN coalesce(p_publish, true) THEN coalesce(p_merged_at, now()) ELSE NULL END;
      INSERT INTO public.app_changelog_entries (
        title,
        body,
        created_by,
        publication_status,
        published_at,
        idempotency_key,
        source_pr
      )
      VALUES (
        v_title,
        v_body,
        NULL,
        CASE WHEN coalesce(p_publish, true) THEN 'published' ELSE 'draft' END,
        v_published_at,
        v_key,
        p_pr_number
      )
      RETURNING id INTO v_changelog_id;
      v_changelog_action := 'created';
    END IF;
  END IF;

  -- Roadmap status updates (never create unknown slugs)
  IF p_roadmap_slugs IS NOT NULL AND array_length(p_roadmap_slugs, 1) IS NOT NULL THEN
    FOREACH v_slug IN ARRAY p_roadmap_slugs LOOP
      v_slug := lower(btrim(coalesce(v_slug, '')));
      IF v_slug = '' THEN
        CONTINUE;
      END IF;
      IF v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
        v_roadmap := v_roadmap || jsonb_build_array(
          jsonb_build_object('slug', v_slug, 'found', false, 'previous_status', NULL, 'status', NULL)
        );
        CONTINUE;
      END IF;

      SELECT * INTO v_row
      FROM public.app_roadmap_items i
      WHERE i.slug = v_slug
      FOR UPDATE;

      IF NOT FOUND THEN
        v_roadmap := v_roadmap || jsonb_build_array(
          jsonb_build_object('slug', v_slug, 'found', false, 'previous_status', NULL, 'status', NULL)
        );
      ELSE
        v_prev_status := v_row.status;
        IF v_row.status IS DISTINCT FROM v_status THEN
          UPDATE public.app_roadmap_items
          SET status = v_status
          WHERE id = v_row.id;
        END IF;
        v_roadmap := v_roadmap || jsonb_build_array(
          jsonb_build_object(
            'slug', v_slug,
            'found', true,
            'previous_status', v_prev_status,
            'status', v_status
          )
        );
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'changelog', jsonb_build_object('id', v_changelog_id, 'action', v_changelog_action),
    'roadmap', v_roadmap
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.ingest_pr_app_future(
  int, text, timestamptz, text, text, text[], text, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_pr_app_future(
  int, text, timestamptz, text, text, text[], text, boolean
) TO service_role;

REVOKE ALL ON FUNCTION public.app_roadmap_base_slug(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_roadmap_allocate_slug(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_roadmap_items_set_slug() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;