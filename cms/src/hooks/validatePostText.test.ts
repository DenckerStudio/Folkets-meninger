import assert from 'node:assert/strict';
import { normalizeDraftSocialText } from '@/hooks/validatePostText';

assert.equal(normalizeDraftSocialText('ingress', '').blueskyText, '');
assert.equal(normalizeDraftSocialText('ingress', null).blueskyText, '');
assert.equal(normalizeDraftSocialText('ingress', undefined).blueskyText, 'ingress');
assert.equal(normalizeDraftSocialText('ingress', undefined, 'milestone:x').blueskyText, '');
assert.equal(normalizeDraftSocialText('  egen  ', '  tekst  ').blueskyText, 'tekst');

console.log('cms/src/hooks/validatePostText.test.ts ok');