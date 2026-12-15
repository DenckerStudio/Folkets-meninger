import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215170000_valgomat_party_positions.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.valgomat_pastander/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.valgomat_party_positions/);
assert.match(migration, /UNIQUE \(parti_id, pastand_id, kilde_url\)/i);
assert.match(migration, /valgomat_party_positions_standpunkt_shape/i);
assert.match(migration, /valgomat_party_position_source_weight/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.valgomat_party_positions FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.valgomat_party_positions TO service_role/i);

console.log('lib/valgomat/party-positions-migration.test.ts ok');