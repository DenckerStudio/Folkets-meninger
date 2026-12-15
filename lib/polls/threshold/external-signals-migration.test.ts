import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261216110000_topic_external_signals.sql'),
  'utf8',
);

assert.match(migration, /BEGIN;/i);
assert.match(migration, /COMMIT;/i);
assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.topic_external_signals/);
assert.match(migration, /topic_external_signals_kind_external_id_unique UNIQUE \(kind, external_id\)/);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.topic_external_signals FROM PUBLIC, anon, authenticated/i,
);
assert.match(migration, /GRANT ALL ON TABLE public\.topic_external_signals TO service_role/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /regjeringen_horing/);
assert.match(migration, /stortinget_kalender/);
assert.match(migration, /rss_headline/);

console.log('lib/polls/threshold/external-signals-migration.test.ts ok');