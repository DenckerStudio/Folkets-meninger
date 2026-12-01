import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261201120000_embedding_v2_read_paths.sql'),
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

assert.match(migration, /CREATE OR REPLACE FUNCTION public\.match_issue_document_chunks_v2/);
assert.match(migration, /embedding_v2 <=> p_query_embedding/);
assert.match(migration, /vector\(1024\)/);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.match_issue_document_chunks_v2\(text, vector, int\)\s+FROM PUBLIC, anon, authenticated/,
);

assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.match_issue_document_chunks_v2\(text, vector, int\)\s+TO anon, authenticated/,
);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.fm_chunk_has_usable_embedding[\s\S]*?FROM PUBLIC, anon, authenticated/,
);

assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.fm_chunk_has_usable_embedding[\s\S]*?TO service_role/,
);

console.log('lib/supabase/embedding-v2-read-paths.test.ts: ok');