import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261226160000_search_query_logs.sql'),
  'utf8',
);

assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.search_query_logs/);
assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /REVOKE ALL ON TABLE public\.search_query_logs FROM PUBLIC, anon, authenticated/);
assert.match(sql, /GRANT SELECT, INSERT ON TABLE public\.search_query_logs TO service_role/);
assert.doesNotMatch(sql, /TO anon/);
assert.doesNotMatch(sql, /n8n_/);

console.log('lib/search/search-query-logs-migration.test.ts ok');