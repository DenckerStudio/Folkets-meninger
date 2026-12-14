import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261214170000_newsletter_subscribers.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.newsletter_subscribers/);
assert.match(migration, /newsletter_subscribers_email_key UNIQUE/);
assert.match(migration, /status IN \('pending', 'confirmed', 'unsubscribed'\)/);
assert.match(migration, /confirmation_token_hash/);
assert.match(migration, /confirmation_token_expires_at/);
assert.match(migration, /unsubscribe_token_hash/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.newsletter_subscribers FROM PUBLIC, anon, authenticated/,
);
assert.match(
  migration,
  /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.newsletter_subscribers TO service_role/,
);
assert.doesNotMatch(migration, /TO authenticated/);
assert.doesNotMatch(migration, /TO anon/);

console.log('lib/newsletter/newsletter-subscribers-migration.test.ts: ok');