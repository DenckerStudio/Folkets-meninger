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
assert.match(sql, /chr\(30\)/);
assert.doesNotMatch(sql, /DROP INDEX IF EXISTS public\.issue_content_drafts_review_queue_idx/);
assert.doesNotMatch(sql, /DROP FUNCTION IF EXISTS public\.n8n_set_issue_translation/);
assert.doesNotMatch(sql, /DELETE FROM issue_translations/);
assert.doesNotMatch(sql, /DELETE FROM issue_content_drafts/);

const fixPath = join(
  process.cwd(),
  'supabase/migrations/20261228133000_admin_queue_rejections_fix.sql',
);
const fixSql = readFileSync(fixPath, 'utf8');
assert.match(fixSql, /chr\(30\)/);
assert.match(fixSql, /issue_content_drafts_review_queue_active_idx/);
assert.doesNotMatch(fixSql, /DROP FUNCTION/);
assert.doesNotMatch(fixSql, /DROP INDEX IF EXISTS public\.issue_content_drafts_review_queue_idx/);

console.log('lib/supabase/admin-queue-rejections-migration.test.ts: ok');