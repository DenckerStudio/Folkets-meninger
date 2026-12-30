import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHurtigsporContentFromSingleSource } from '@/lib/admin/hurtigspor/content/single-source-build';
import { parseRegjeringenRssXml } from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = fs.readFileSync(
  path.join(root, 'fixtures/politiloven-regjeringen-2026-12-30.xml'),
  'utf8',
);

const docs = parseRegjeringenRssXml(fixture, '2026-12-30T07:54:00.000Z');
assert.equal(docs.length, 1);
const doc = docs[0];
assert.equal(doc.eventKind, 'lov_ikrafttredelse');
assert.equal(doc.facts.lawRef, 'politiloven');
assert.equal(doc.facts.ikraftDato, '1. januar 2027');

const built = buildHurtigsporContentFromSingleSource(doc);
assert.equal(built.ok, true);
if (!built.ok) throw new Error('expected build ok');
assert.match(built.content.blogBodyMd, /politiloven/);
assert.match(built.content.blogBodyMd, /1\. januar 2027/);
assert.match(built.content.blogTitle, /Våpen blir hovedregel for politiet/);

console.log('lib/admin/hurtigspor/parsers/regjeringen-rss.test.ts: ok');