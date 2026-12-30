import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyAiSmoothingToTemplate,
  buildHurtigsporContentFromSingleSource,
} from '@/lib/admin/hurtigspor/content/single-source-build';
import { parseRegjeringenRssXml } from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';

const buildSrc = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'single-source-build.ts'),
  'utf8',
);
assert.doesNotMatch(buildSrc, /getServiceSupabase|fetchSak|stortinget_issues|payloadFetch/);
assert.doesNotMatch(buildSrc, /from '@\/lib\/supabase'/);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = fs.readFileSync(
  path.join(root, 'fixtures/politiloven-regjeringen-2026-12-30.xml'),
  'utf8',
);
const doc = parseRegjeringenRssXml(fixture, '2026-12-30T07:54:00.000Z')[0];

const template = buildHurtigsporContentFromSingleSource(doc);
assert.equal(template.ok, true);
if (!template.ok) throw new Error('template');

const badAi = applyAiSmoothingToTemplate({
  doc,
  templateBodyMd: template.templateText,
  smoothedBodyMd: 'Ny påstand uten kilde: 99 prosent økning i 2099.',
});
assert.equal(badAi.ok, true);
if (!badAi.ok) throw new Error('fallback expected');
assert.equal(badAi.content.templateFallback, true);

console.log('lib/admin/hurtigspor/content/single-source-build.test.ts: ok');