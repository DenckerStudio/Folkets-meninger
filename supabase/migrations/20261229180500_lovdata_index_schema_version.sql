-- Lovdata Meilisearch / parser schema version for automatic full rebuild.
ALTER TABLE public.lovdata_index_state
  ADD COLUMN IF NOT EXISTS index_schema_version text;

COMMENT ON COLUMN public.lovdata_index_state.index_schema_version IS
  'fm-web LOVDATA_INDEX_SCHEMA_VERSION at last successful sync; mismatch triggers full rebuild.';