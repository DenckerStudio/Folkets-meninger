import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261224120000_publishing_studio_drafts.sql'),
  'utf8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.publishing_some_drafts/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.publishing_newsletter_drafts/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.publishing_some_drafts FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.publishing_some_drafts TO service_role/i);
assert.match(migration, /publishing_some_drafts_admin_select/);

console.log('lib/admin/publishing-studio/publishing-migration.test.ts: ok');