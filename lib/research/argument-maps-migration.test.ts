import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215030000_research_argument_maps.sql'),
  'utf-8',
);

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.research_argument_maps/);
assert.match(migration, /UNIQUE \(theme, week_start\)/i);
assert.match(migration, /research_argument_maps_week_start_desc_idx/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /REVOKE ALL ON TABLE public\.research_argument_maps FROM PUBLIC, anon, authenticated/i);
assert.match(migration, /GRANT ALL ON TABLE public\.research_argument_maps TO service_role/i);
assert.match(migration, /CREATE OR REPLACE FUNCTION public\.n8n_upsert_research_argument_map\(p jsonb\)/i);
assert.match(migration, /SECURITY DEFINER/i);
assert.match(migration, /SET search_path = public, pg_temp/i);
assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.n8n_upsert_research_argument_map\(jsonb\)[\s\S]*FROM PUBLIC, anon, authenticated/i,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.n8n_upsert_research_argument_map\(jsonb\) TO service_role/i,
);
assert.match(migration, /ON CONFLICT \(theme, week_start\) DO UPDATE/i);

console.log('lib/research/argument-maps-migration.test.ts ok');