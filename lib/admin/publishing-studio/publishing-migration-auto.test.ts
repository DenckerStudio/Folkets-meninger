import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const migration = readFileSync(
  join(repoRoot, 'supabase/migrations/20261226221000_publishing_some_auto.sql'),
  'utf8',
);

assert.match(migration, /generation_fingerprint/);
assert.match(migration, /internal_fact_receipt/);
assert.match(migration, /workflow_status IN \('draft', 'scheduled', 'avvist'\)/);
assert.match(migration, /publishing_some_drafts_generation_dedup_idx/);

const stortingetActivity = readFileSync(
  join(repoRoot, 'supabase/migrations/20261227103000_publishing_some_stortinget_activity.sql'),
  'utf8',
);
assert.match(stortingetActivity, /stortinget_activity/);

console.log('lib/admin/publishing-studio/publishing-migration-auto.test.ts: ok');