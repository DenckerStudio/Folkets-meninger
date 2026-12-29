import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261229210000_publishing_some_quality_threads.sql'),
  'utf8',
);

assert.match(migration, /thread_parts/);
assert.match(migration, /quality_gate/);
assert.match(migration, /publishing_some_publish_jobs/);
assert.match(migration, /publishing_some_trial_picks/);
assert.match(migration, /REVOKE ALL ON TABLE public\.publishing_some_publish_jobs/i);

console.log('lib/admin/publishing-studio/publishing-quality-migration.test.ts: ok');