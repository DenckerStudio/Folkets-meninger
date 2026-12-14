import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeDraftSocialText } from '@/lib/blog/draft-social-text';

assert.equal(normalizeDraftSocialText('ingress', '').blueskyText, '');
assert.equal(normalizeDraftSocialText('ingress', null).blueskyText, '');
assert.equal(normalizeDraftSocialText('ingress', undefined).blueskyText, 'ingress');
assert.equal(normalizeDraftSocialText('ingress', undefined, 'milestone:x').blueskyText, '');
assert.equal(normalizeDraftSocialText('  egen  ', '  tekst  ').blueskyText, 'tekst');

const cmsSrc = readFileSync(
  join(process.cwd(), 'cms/src/hooks/validatePostText.ts'),
  'utf8',
);
assert.match(cmsSrc, /blueskyText !== undefined/);
assert.match(cmsSrc, /milestone:/);

console.log('lib/blog/draft-social-text.test.ts ok');