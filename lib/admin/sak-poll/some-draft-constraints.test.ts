import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root = join(import.meta.dirname, '../../..');
const migration = readFileSync(
  join(root, 'supabase/migrations/20261227103000_publishing_some_stortinget_activity.sql'),
  'utf8',
);
const studioMigration = readFileSync(
  join(root, 'supabase/migrations/20261226221000_publishing_some_auto.sql'),
  'utf8',
);

const someDraftSrc = readFileSync(join(root, 'lib/admin/sak-poll/some-draft-from-sak.ts'), 'utf8');

assert.match(studioMigration, /related_kind IS NULL OR related_kind IN \('blog', 'sak'/);
assert.match(migration, /'stortinget_activity'/);
assert.match(someDraftSrc, /related_kind: 'sak'/);
assert.match(someDraftSrc, /auto_source_kind: 'stortinget_activity'/);
assert.doesNotMatch(someDraftSrc, /related_kind:\s*'stortinget_issue'/);
assert.doesNotMatch(someDraftSrc, /auto_source_kind:\s*'admin_sak_detail'/);

console.log('lib/admin/sak-poll/some-draft-constraints.test.ts: ok');