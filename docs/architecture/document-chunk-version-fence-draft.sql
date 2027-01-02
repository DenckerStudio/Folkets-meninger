-- NOT A SUPABASE MIGRATION. Review-only proposal. Do not run on production.
-- A content update must invalidate any in-flight embedding result, including
-- legacy/no-worker calls that only carry a chunk UUID. Preserve UUID and
-- embedding when content is identical; rotate UUID when content changes.
-- Not an association-wide writer lock or a historical repair procedure.
BEGIN;
SET LOCAL lock_timeout = '2s';
-- BEGIN REVIEW-ONLY DDL
LOCK TABLE public.document_chunks IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.document_chunks'::regclass
  ) THEN
    RAISE EXCEPTION 'chunk version fence requires independent UUIDs; incoming foreign key exists';
  END IF;
END;
$$;

CREATE FUNCTION public.invalidate_changed_document_chunk_embedding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  -- The row identity is the worker's content-version token.
  NEW.id := pg_catalog.gen_random_uuid();
  NEW.embedding_v2 := NULL;
  NEW.embedding_v2_status := 'pending';
  NEW.embedding_v2_attempts := 0;
  NEW.embedding_v2_model := NULL;
  NEW.embedding_v2_at := NULL;
  NEW.embedding_v2_claimed_at := NULL;
  NEW.embedding_v2_claimed_by := NULL;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.invalidate_changed_document_chunk_embedding()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER invalidate_changed_document_chunk_embedding
BEFORE UPDATE ON public.document_chunks
FOR EACH ROW
WHEN (OLD.content IS DISTINCT FROM NEW.content)
EXECUTE FUNCTION public.invalidate_changed_document_chunk_embedding();
-- END REVIEW-ONLY DDL
-- Intentionally not committed. Apply only after external UUID reference audit,
-- all-writer compatibility, fresh backup, isolated restore and explicit approval.
ROLLBACK;
