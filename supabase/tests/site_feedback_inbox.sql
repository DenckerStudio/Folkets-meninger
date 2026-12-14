-- Integrasjonstest: site_feedback inbox-kolonner og kategorier skjevhet/personvern (CI db-security).
-- Kjøres etter fase 1-migrasjoner, før prod-drift DROP av site_feedback.

DO $$
DECLARE
  v_id uuid;
  v_category text;
  v_status text;
  v_cat text;
BEGIN
  IF to_regclass('public.site_feedback') IS NULL THEN
    RAISE EXCEPTION 'site_feedback_inbox.sql: forventer public.site_feedback (20260806140000 + 20261214150000)';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.site_feedback'::regclass
      AND conname = 'site_feedback_category_check'
  ) THEN
    RAISE EXCEPTION 'site_feedback_category_check mangler';
  END IF;

  IF has_table_privilege('anon', 'public.site_feedback', 'SELECT') THEN
    RAISE EXCEPTION 'anon skal ikke ha SELECT på site_feedback';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.site_feedback', 'UPDATE') THEN
    RAISE EXCEPTION 'service_role mangler UPDATE på site_feedback';
  END IF;

  SET LOCAL ROLE service_role;

  FOREACH v_cat IN ARRAY ARRAY['skjevhet', 'personvern']::text[]
  LOOP
    INSERT INTO public.site_feedback (email, category, message)
    VALUES (
      'ci-site-feedback@example.com',
      v_cat,
      format('CI: test av kategori %s og standard status.', v_cat)
    )
    RETURNING id, category, status INTO v_id, v_category, v_status;

    IF v_category IS DISTINCT FROM v_cat THEN
      RAISE EXCEPTION 'insert: forventet category %, fikk %', v_cat, v_category;
    END IF;
    IF v_status IS DISTINCT FROM 'ny' THEN
      RAISE EXCEPTION 'insert (%): forventet status ny, fikk %', v_cat, v_status;
    END IF;

    RESET ROLE;
    DELETE FROM public.site_feedback WHERE id = v_id;
    SET LOCAL ROLE service_role;
  END LOOP;
END;
$$;