import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrations } from '../migrations/index';

const migrationDir = fileURLToPath(new URL('../migrations/', import.meta.url));
const sql = readFileSync(`${migrationDir}20261228_120000_post_updates.ts`, 'utf8');

for (const needle of [
  'version_post_id',
  '_post_updates_v_version_post_id_posts_id_fk',
  'post_updates_id',
  'payload_locked_documents_rels_post_updates_fk',
  'ON DELETE cascade',
  'payload_locked_documents_rels_post_updates_id_idx',
  'post_updates_updated_at_idx',
  'post_updates__status_idx',
]) {
  assert.ok(sql.includes(needle), `migrasjon mangler: ${needle}`);
}

assert.match(sql, /post_updates_post_id_posts_id_fk[\s\S]*ON DELETE cascade/);
assert.equal(migrations.some((m) => m.name === '20261228_120000_post_updates'), true);

console.log('cms/src/migration-tests/postUpdates.migration.test.ts ok');