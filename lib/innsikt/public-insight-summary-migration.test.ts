import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261221110000_public_insight_summary_rpc.sql'),
  'utf-8',
);

assert.match(migration, /FUNCTION public\.get_public_insight_summary\(\)/);
assert.match(migration, /SET search_path = public, pg_temp/);
assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.get_public_insight_summary\(\) FROM PUBLIC, anon, authenticated/,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.get_public_insight_summary\(\) TO anon, authenticated, service_role/,
);
assert.match(migration, /v_min_cell constant int := 5/);
assert.match(migration, /weekly_activity/);
assert.match(migration, /most_split_issues/);
assert.match(migration, /most_consensus_issues/);

const guard = readFileSync(join(process.cwd(), 'supabase/tests/security-guard.sql'), 'utf-8');
assert.match(guard, /get_public_insight_summary/);

console.log('lib/innsikt/public-insight-summary-migration.test.ts: ok');