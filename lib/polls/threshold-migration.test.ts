import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215190000_poll_threshold_and_debate_metrics.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /analyzed_comment_count/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.poll_threshold_candidates/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.poll_threshold_alerts/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.poll_threshold_candidates FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.poll_threshold_candidates TO service_role/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /n8n_upsert_debate_summary_package\(p jsonb\)/i);

console.log('lib/polls/threshold-migration.test.ts ok');