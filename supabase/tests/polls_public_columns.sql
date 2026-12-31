-- Disposable DB only. Check actual queries in addition to effective privileges.
BEGIN;

INSERT INTO public.polls (id, track, status, title) VALUES
  ('31b00000-0000-4000-8000-000000000001', 'citizen', 'open', 'Synthetic A'),
  ('31b00000-0000-4000-8000-000000000002', 'citizen', 'closed', 'Synthetic B'),
  ('31b00000-0000-4000-8000-000000000003', 'citizen', 'draft', 'Synthetic C'),
  ('31b00000-0000-4000-8000-000000000004', 'system', 'open', 'Synthetic D');

DO $$
DECLARE
  reader name;
  visible_ids uuid[];
BEGIN
  FOREACH reader IN ARRAY ARRAY['anon', 'authenticated']::name[] LOOP
    EXECUTE format('SET LOCAL ROLE %I', reader);
    IF has_table_privilege(current_user, 'public.polls', 'SELECT')
       OR EXISTS (
         SELECT 1 FROM pg_attribute
         WHERE attrelid = 'public.polls'::regclass AND attnum > 0 AND NOT attisdropped
           AND attname NOT IN (
             'id', 'track', 'status', 'title', 'neutral_summary', 'source_urls', 'stortinget_issue_id',
             'opens_at', 'closes_at', 'created_at', 'updated_at', 'expired_at', 'restored_at'
           )
           AND has_column_privilege(current_user, 'public.polls', attname, 'SELECT')
       ) THEN
      RAISE EXCEPTION 'Unexpected SELECT grant for %', reader;
    END IF;

    PERFORM id, track, status, title, neutral_summary, source_urls, stortinget_issue_id,
            opens_at, closes_at, created_at, updated_at, expired_at, restored_at
    FROM public.polls WHERE track = 'stortinget' AND status IN ('open', 'closed')
    ORDER BY created_at DESC LIMIT 1;

    SELECT array_agg(id ORDER BY id) INTO visible_ids FROM public.polls
      WHERE id BETWEEN '31b00000-0000-4000-8000-000000000001' AND '31b00000-0000-4000-8000-000000000004';
    IF visible_ids IS DISTINCT FROM ARRAY[
      '31b00000-0000-4000-8000-000000000001', '31b00000-0000-4000-8000-000000000002'
    ]::uuid[] THEN
      RAISE EXCEPTION 'Unexpected poll visibility for %', reader;
    END IF;

    BEGIN
      PERFORM generation_metadata FROM public.polls LIMIT 0;
      RAISE EXCEPTION 'Metadata projection allowed for %', reader;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM * FROM public.polls LIMIT 0;
      RAISE EXCEPTION 'Wildcard projection allowed for %', reader;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    PERFORM public.get_poll_totals('31b00000-0000-4000-8000-000000000001');
    PERFORM public.get_poll_totals_by_fylke('31b00000-0000-4000-8000-000000000001', 5);
    RESET ROLE;
  END LOOP;
END;
$$;

SET LOCAL ROLE service_role;
DO $$
BEGIN
  PERFORM generation_metadata FROM public.polls WHERE id = '31b00000-0000-4000-8000-000000000003';
  IF NOT FOUND THEN RAISE EXCEPTION 'Expected service access to synthetic draft'; END IF;
END;
$$;
ROLLBACK;
