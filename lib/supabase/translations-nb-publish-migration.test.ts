import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migrationPath = join(
  process.cwd(),
  'supabase/migrations/20261214210000_translations_nb_publish.sql',
);

const sql = readFileSync(migrationPath, 'utf8');

assert.match(sql, /CHECK \(lang IN \('nb', 'nn', 'en'\)\)/);
assert.match(
  sql,
  /UPDATE issue_translations[\s\S]+WHERE lang = 'en'/,
);

const dropDraft =
  /DROP FUNCTION IF EXISTS public\.n8n_set_issue_content_draft\(\s*text, text, boolean, text, boolean, text, text\[\], text\[\], text, text\s*\)/;
assert.match(sql, dropDraft);

const grantDraft =
  /GRANT EXECUTE ON FUNCTION public\.n8n_set_issue_content_draft\(\s*text, text, boolean, text, boolean, text, text\[\], text\[\], text, text, boolean, boolean, boolean\s*\)\s+TO service_role/;
assert.match(sql, grantDraft);

assert.match(sql, /p_clear_seo boolean DEFAULT false/);
assert.match(sql, /WHEN p_clear_seo THEN NULL/);

assert.match(
  sql,
  /DROP FUNCTION IF EXISTS public\.n8n_set_issue_translation\(text, text, text, text, text\)/,
);
assert.match(
  sql,
  /GRANT EXECUTE ON FUNCTION public\.n8n_set_issue_translation\(text, text, text, text, text, boolean\)\s+TO service_role/,
);

assert.match(sql, /RAISE EXCEPTION 'invalid_lang: %'/);
assert.doesNotMatch(sql, /INSERT INTO public\.issue_translations/i);

console.log('lib/supabase/translations-nb-publish-migration.test.ts: ok');