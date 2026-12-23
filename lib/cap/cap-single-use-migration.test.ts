import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261223120000_cap_single_use_store.sql'),
  'utf8',
);

assert.match(migration, /cap_single_use_store/);
assert.match(migration, /cap_claim_single_use_key/);
assert.match(migration, /cap_store_single_use_key/);
assert.match(migration, /cap_consume_single_use_key/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.cap_single_use_store FROM PUBLIC, anon, authenticated/,
);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.cap_consume_single_use_key/);

console.log('lib/cap/cap-single-use-migration.test.ts: ok');