import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(process.cwd(), 'cms/src/migrations/20261228_120000_post_updates.ts'),
  'utf8',
);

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

console.log('post_updates_migration.test.ts: ok');