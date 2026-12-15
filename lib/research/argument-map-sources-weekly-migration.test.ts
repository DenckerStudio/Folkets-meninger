import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215160000_argument_map_sources_weekly.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.research_issue_weekly_summaries/);
assert.match(migration, /UNIQUE \(issue_id, iso_week\)/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.research_issue_weekly_summaries FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.research_issue_weekly_summaries TO service_role/i);
assert.match(
  migration,
  /CREATE OR REPLACE FUNCTION public\.n8n_upsert_research_issue_weekly_summary\(p jsonb\)/i,
);
assert.match(migration, /published = false/i);
assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.n8n_upsert_research_issue_weekly_summary\(jsonb\)[\s\S]*FROM PUBLIC, anon, authenticated/i,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.n8n_upsert_research_issue_weekly_summary\(jsonb\) TO service_role/i,
);
assert.match(migration, /ON CONFLICT \(issue_id, iso_week\) DO UPDATE/i);

console.log('lib/research/argument-map-sources-weekly-migration.test.ts ok');