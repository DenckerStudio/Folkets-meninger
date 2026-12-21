import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261221140000_politician_media_appearances.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.politician_media_appearances/);
assert.match(
  migration,
  /UNIQUE \(politician_id, source, episode_prf_id, topic\)/,
);
assert.match(migration, /politician_media_appearances_politician_air_date_idx/);
assert.match(migration, /politician_media_appearances_episode_prf_id_idx/);
assert.match(migration, /politician_media_appearances_air_date_idx/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.politician_media_appearances FROM PUBLIC, anon, authenticated/i,
);
assert.match(
  migration,
  /GRANT SELECT ON TABLE public\.politician_media_appearances TO anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.politician_media_appearances TO service_role/i);
assert.match(migration, /politician_media_appearances_public_read/i);
assert.match(migration, /USING \(id IS NOT NULL\)/);

assert.match(migration, /DROP CONSTRAINT IF EXISTS topic_external_signals_kind_check/);
assert.match(migration, /'nrk_debatten'/);
assert.match(migration, /'regjeringen_horing'/);
assert.match(migration, /'stortinget_kalender'/);
assert.match(migration, /'rss_headline'/);
assert.match(migration, /'stortinget_sak'/);

console.log('lib/supabase/politician-media-appearances-migration.test.ts ok');