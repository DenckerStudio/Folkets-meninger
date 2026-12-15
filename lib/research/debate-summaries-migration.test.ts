import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215180000_debate_summary_drafts.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.debate_summary_packages/);
assert.match(migration, /debate_summary_packages_topic_period_idx/);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.debate_summary_drafts/);
assert.match(migration, /author_kind text NOT NULL DEFAULT 'user'/);
assert.match(migration, /n8n_upsert_debate_summary_package\(p jsonb\)/i);
assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.n8n_upsert_debate_summary_package\(jsonb\)[\s\S]*FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.n8n_upsert_debate_summary_package\(jsonb\) TO service_role/i);
assert.match(migration, /REVOKE ALL ON TABLE public\.debate_summary_packages FROM PUBLIC, anon, authenticated/i);
assert.match(migration, /admin_publish_system_citizen_opinion/i);

console.log('lib/research/debate-summaries-migration.test.ts ok');