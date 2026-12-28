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
assert.match(migration, /^BEGIN;/m);
assert.match(migration, /lock_timeout/);

const bodyHtmlMigration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261228103000_publishing_newsletter_body_html.sql'),
  'utf8',
);
assert.match(bodyHtmlMigration, /body_html/);
assert.match(bodyHtmlMigration, /weekly_sources/);

const cmdkBackfill = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261228150000_publishing_newsletter_cmdk_backfill.sql'),
  'utf8',
);
assert.match(cmdkBackfill, /body_html = intro_text/);
assert.match(cmdkBackfill, /listmonk_campaign_ref IS NULL/);
assert.match(cmdkBackfill, /2\. Hva folk lurte på/);
assert.doesNotMatch(cmdkBackfill, /intro_text\) ~ '\^</);

console.log('lib/admin/publishing-studio/publishing-approval-migration.test.ts: ok');