import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migrationPath = join(
  process.cwd(),
  'supabase/migrations/20261228121500_admin_queue_rejections.sql',
);
const sql = readFileSync(migrationPath, 'utf8');

assert.match(sql, /ADD COLUMN IF NOT EXISTS queue_rejected_at/);
assert.match(sql, /ADD COLUMN IF NOT EXISTS review_dismissed_at/);
assert.match(sql, /issue_translations_admin_queue_idx/);
assert.doesNotMatch(sql, /DELETE FROM issue_translations/);
assert.doesNotMatch(sql, /DELETE FROM issue_content_drafts/);

console.log('lib/supabase/admin-queue-rejections-migration.test.ts: ok');