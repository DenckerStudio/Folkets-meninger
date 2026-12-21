import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261221130000_stortinget_sporsmal.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.stortinget_sporsmal/i);
assert.match(migration, /sporsmal_type_check CHECK/i);
assert.match(migration, /search_tsv tsvector GENERATED ALWAYS/i);
assert.match(migration, /to_tsvector\('norwegian'/i);
assert.match(migration, /ALTER TABLE public\.stortinget_sporsmal ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /REVOKE ALL ON TABLE public\.stortinget_sporsmal FROM anon/i);
assert.match(migration, /GRANT SELECT ON TABLE public\.stortinget_sporsmal TO anon/i);
assert.match(migration, /GRANT ALL ON TABLE public\.stortinget_sporsmal TO service_role/i);
assert.match(migration, /stortinget_sporsmal_public_read/i);

console.log('lib/supabase/stortinget-sporsmal-migration.test.ts ok');