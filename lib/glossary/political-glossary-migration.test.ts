import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261224230000_political_glossary_terms.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.political_glossary_terms/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /political_glossary_terms_select_active/);
assert.match(migration, /USING \(is_active = true\)/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.political_glossary_terms FROM PUBLIC, anon, authenticated/,
);
assert.match(migration, /GRANT SELECT ON TABLE public\.political_glossary_terms TO anon, authenticated/);
assert.match(
  migration,
  /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.political_glossary_terms TO service_role/,
);
assert.match(migration, /ON CONFLICT \(slug\) DO NOTHING/);
assert.match(migration, /'kortvedtak'/);
assert.match(migration, /'parlamentarisme'/);
assert.match(migration, /kabinettsporsmal[\s\S]*?spørsmål om tillit/);
assert.doesNotMatch(migration, /ARRAY\[[^\]]*'ordfører'/);
assert.doesNotMatch(migration, /ARRAY\[[^\]]*'presidenten'/);
assert.doesNotMatch(migration, /ARRAY\[[^\]]*'budsjettet'/);
assert.doesNotMatch(migration, /ARRAY\[[^\]]*'resolusjon'/);
assert.doesNotMatch(migration, /presidentmer/i);
assert.doesNotMatch(migration, /WITH CHECK \(true\)/i);

console.log('lib/glossary/political-glossary-migration.test.ts: ok');