import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215210000_wakeup_report_drafts.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.wakeup_report_drafts/);
assert.match(migration, /wakeup_report_drafts_request_id_unique/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.wakeup_report_drafts FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.wakeup_report_drafts TO service_role/i);
assert.match(migration, /n8n_upsert_wakeup_report\(p jsonb\)/i);
assert.match(migration, /endringsonske/);
assert.match(migration, /n8n_upsert_debate_summary_package\(p jsonb\)/i);

console.log('lib/research/wakeup-reports/wakeup-migration.test.ts ok');