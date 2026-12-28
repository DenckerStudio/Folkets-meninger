import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261228013000_publishing_studio_approval_workflow.sql'),
  'utf8',
);

assert.match(migration, /til_godkjenning/);
assert.match(migration, /godkjent/);
assert.match(migration, /publishing_some_drafts_workflow_status_check/);
assert.match(migration, /publishing_newsletter_drafts_workflow_status_check/);

console.log('lib/admin/publishing-studio/publishing-approval-migration.test.ts: ok');