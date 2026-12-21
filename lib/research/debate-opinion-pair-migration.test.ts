import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261221120000_debate_opinion_pair_and_stortinget_sak_signal.sql'),
  'utf-8',
);

assert.match(migration, /folkets_mening_for/);
assert.match(migration, /folkets_mening_imot/);
assert.match(migration, /stortinget_sak/);
assert.match(migration, /REVOKE ALL ON FUNCTION public\.n8n_upsert_debate_summary_package\(jsonb\)/i);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.n8n_upsert_debate_summary_package\(jsonb\) TO service_role/i);

console.log('lib/research/debate-opinion-pair-migration.test.ts ok');