import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migrationPath = join(
  process.cwd(),
  'supabase/migrations/20261207140000_n8n_claim_chunks_missing_v2_fresh_priority.sql',
);
const priorPath = join(
  process.cwd(),
  'supabase/migrations/20261112120000_n8n_claim_chunks_missing_v2_issueless_fallback.sql',
);

const migration = readFileSync(migrationPath, 'utf8');
const prior = readFileSync(priorPath, 'utf8');

assert.match(
  migration,
  /CREATE OR REPLACE FUNCTION public\.n8n_claim_chunks_missing_v2\(\s*p_lane text,/,
);
assert.match(migration, /SECURITY DEFINER/);
assert.match(migration, /SET search_path = public, pg_temp/);

assert.doesNotMatch(migration, /\bembedding_status\b/);
assert.doesNotMatch(migration, /fm_chunk_has_usable_embedding/);
assert.doesNotMatch(migration, /n8n_embedding_backlog_health/);
assert.doesNotMatch(migration, /fm_estimate_pending_chunk_count/);

assert.match(migration, /v_fresh_cutoff timestamptz := now\(\) - interval '48 hours'/);
assert.match(migration, /v_fresh_lim := greatest\(1, \(v_lim \+ 3\) \/ 4\)/);

assert.match(
  migration,
  /c\.created_at >= v_fresh_cutoff[\s\S]*ORDER BY c\.created_at DESC, c\.id ASC[\s\S]*LIMIT v_fresh_lim[\s\S]*FOR UPDATE OF c SKIP LOCKED/,
);

assert.match(migration, /v_need := v_lim - \(SELECT count\(\*\)::int FROM _fm_v2_claim_picked\)/);

assert.match(
  migration,
  /IF v_lane = 'background' AND v_need > 0 THEN[\s\S]*WHERE c\.issue_id IS NULL/,
);

assert.doesNotMatch(
  migration,
  /IF v_lane = 'background' AND \(SELECT count\(\*\)::int FROM _fm_v2_claim_picked\) = 0 THEN/,
);

assert.match(migration, /CASE WHEN r\.is_fresh THEN 0 ELSE 1 END ASC/);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.n8n_claim_chunks_missing_v2\(text, int, text, int\) FROM PUBLIC, anon, authenticated;/,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.n8n_claim_chunks_missing_v2\(text, int, text, int\) TO service_role;/,
);
assert.doesNotMatch(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.n8n_claim_chunks_missing_v2[\s\S]*TO authenticated;/,
);

assert.match(
  prior,
  /IF v_lane = 'background' AND \(SELECT count\(\*\)::int FROM _fm_v2_claim_picked\) = 0 THEN/,
);
assert.doesNotMatch(prior, /v_fresh_cutoff/);

console.log(
  'lib/supabase/n8n-claim-chunks-missing-v2-fresh-priority-migration.test.ts: ok',
);