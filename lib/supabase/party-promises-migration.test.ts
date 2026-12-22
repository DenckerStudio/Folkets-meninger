import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261222100000_party_promises.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.party_promises/);
assert.match(migration, /extracted_hash text NOT NULL/);
assert.match(migration, /party_promises_extracted_hash_unique UNIQUE \(extracted_hash\)/);
assert.match(migration, /party_promises_party_code_period_idx/);
assert.match(migration, /party_promises_topic_tags_gin_idx/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.party_promises FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT SELECT ON TABLE public\.party_promises TO anon, authenticated/i);
assert.match(migration, /GRANT ALL ON TABLE public\.party_promises TO service_role/i);
assert.match(migration, /party_promises_public_read/i);
assert.match(migration, /USING \(id IS NOT NULL\)/);

console.log('lib/supabase/party-promises-migration.test.ts ok');