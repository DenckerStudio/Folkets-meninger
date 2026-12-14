import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261214150000_site_feedback_inbox.sql'),
  'utf-8',
);

assert.match(migration, /DROP CONSTRAINT IF EXISTS site_feedback_category_check/);
assert.match(
  migration,
  /site_feedback_category_check[\s\S]*?CHECK \(category IN \('idé', 'feil', 'spørsmål', 'skjevhet', 'personvern', 'annet'\)\)/,
);
assert.match(migration, /ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ny'/);
assert.match(migration, /site_feedback_status_check[\s\S]*?'ny', 'lest', 'besvart'/);
assert.match(migration, /site_feedback_status_created_at_idx[\s\S]*?\(status, created_at DESC\)/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /site_feedback_service/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.site_feedback FROM PUBLIC, anon, authenticated/,
);
assert.match(
  migration,
  /GRANT SELECT, INSERT, UPDATE ON TABLE public\.site_feedback TO service_role/,
);
assert.doesNotMatch(migration, /TO authenticated/);
assert.doesNotMatch(migration, /TO anon/);

console.log('lib/site-feedback/site-feedback-inbox-migration.test.ts: ok');