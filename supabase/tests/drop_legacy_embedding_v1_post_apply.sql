-- Smoke etter lineær migrasjonskjede (supabase db reset): drop v1 er applied og PL/pgSQL kompilerer.
DO $$
BEGIN
  IF to_regprocedure('public.admin_get_embedding_coverage(uuid)') IS NULL THEN
    RAISE EXCEPTION 'admin_get_embedding_coverage mangler etter migrasjonskjede';
  END IF;

  IF to_regprocedure('public.n8n_match_issue_document_chunks_v2(text,text,int)') IS NULL THEN
    RAISE EXCEPTION 'n8n_match_issue_document_chunks_v2 mangler etter migrasjonskjede';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'document_chunks'
      AND column_name IN ('embedding', 'embedding_status')
  ) THEN
    RAISE EXCEPTION 'document_chunks har fortsatt legacy embedding-kolonner';
  END IF;

  PERFORM pg_get_functiondef('public.admin_get_embedding_coverage(uuid)'::regprocedure);
  PERFORM pg_get_functiondef('public.n8n_embedding_backlog_health()'::regprocedure);

  RAISE NOTICE 'drop_legacy_embedding_v1_post_apply.sql: ok';
END $$;