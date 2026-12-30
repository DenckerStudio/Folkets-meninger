import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const migrationPath = join(
  root,
  'supabase/migrations/20261230180000_godkjenning_queue_archive.sql',
);
const sql = readFileSync(migrationPath, 'utf8');

assert.match(sql, /godkjenning_queue_auto_archive_days/);
assert.match(sql, /godkjenning_queue_archive/);
assert.match(sql, /title_snapshot/);
assert.match(sql, /'arkivert'/);
assert.match(sql, /queue_archived_at/);
assert.doesNotMatch(sql, /DROP TABLE/);

console.log('lib/supabase/godkjenning-queue-archive-migration.test.ts: ok');