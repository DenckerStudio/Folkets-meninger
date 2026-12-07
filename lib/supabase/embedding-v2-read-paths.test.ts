import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261207120000_drop_legacy_embedding_v1.sql'),
  'utf-8',
);

assert.match(
  migration,
  /CREATE OR REPLACE FUNCTION public\.fm_chunk_has_usable_embedding[\s\S]*?p_embedding_v2 IS NOT NULL\s+AND p_embedding_v2_status = 'ready'/,
);

assert.doesNotMatch(
  migration,
  /p_embedding IS NOT NULL AND p_embedding_status = 'ready'/,
  'legacy nomic must not count as usable',
);

assert.match(migration, /CREATE OR REPLACE FUNCTION public\.n8n_match_issue_document_chunks_v2/);
assert.match(migration, /match_issue_document_chunks_v2\(/);
assert.match(migration, /vector\(1024\)/);

assert.match(
  migration,
  /DROP FUNCTION IF EXISTS public\.match_issue_document_chunks\(text, vector, int\)/,
);

assert.match(migration, /DROP COLUMN IF EXISTS embedding_status/);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.fm_chunk_has_usable_embedding\(public\.vector, text\)[\s\S]*?FROM PUBLIC, anon, authenticated/,
);

assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.fm_chunk_has_usable_embedding\(public\.vector, text\)[\s\S]*?TO service_role/,
);

console.log('lib/supabase/embedding-v2-read-paths.test.ts: ok');