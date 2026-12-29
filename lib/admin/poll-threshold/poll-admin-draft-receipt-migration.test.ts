import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../../..');
const migration = readFileSync(
  join(root, 'supabase/migrations/20261229020000_poll_admin_draft_receipts.sql'),
  'utf8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.poll_admin_draft_receipts/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.poll_admin_draft_receipts FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.poll_admin_draft_receipts TO service_role/i);

console.log('lib/admin/poll-threshold/poll-admin-draft-receipt-migration.test.ts: ok');