import assert from 'node:assert/strict';
import {
  composeSomePostText,
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
} from '@/lib/admin/publishing-studio/channels';
import { composeSomeThreadParts } from '@/lib/admin/publishing-studio/some-motor/compose-thread';
import { INTERNAL_PHRASE_RE } from '@/lib/admin/publishing-studio/some-motor/thread-sentence-filter';

const corpus = [
  'MDG-representanter foreslår forbud mot fossilreklame, blant annet for fossil energi og fossildrevne biler.',
  'Energi- og miljøkomiteen tilrår at forslaget ikke vedtas.',
  'Stortinget skal behandle saken 7. januar 2027.',
  'Mindretallet fra SV, Rødt og MDG støtter likevel et forbud.',
].join(' ');

const result = composeSomeThreadParts({
  channel: 'bluesky',
  corpus,
  lead: corpus.split('.')[0] + '.',
  linkUrl: 'https://lenke.folkets-meninger.no/UVWFP',
  hashtags: ['#FolketsMeninger'],
});

assert.equal(result.ok, true);
const parts = result.parts;
assert.ok(parts.length >= 2 && parts.length <= 3);
for (const part of parts) {
  assert.ok(part.bodyText.length > 20);
  assert.match(part.bodyText, /[.!?]$/);
  assert.equal(INTERNAL_PHRASE_RE.test(part.bodyText), false);
  assert.doesNotMatch(part.bodyText, /artikkel \(utdrag\)/i);
  const limit = SOME_CHANNEL_CHAR_LIMITS.bluesky;
  const composed = composeSomePostText({
    body: part.bodyText,
    linkUrl: part.partIndex === parts.length - 1 ? 'https://lenke.folkets-meninger.no/UVWFP' : null,
    hashtags: part.partIndex === parts.length - 1 ? ['#FolketsMeninger'] : [],
  });
  assert.ok(effectiveSomeTextLength('bluesky', composed) <= limit);
}

console.log('lib/admin/publishing-studio/some-motor/compose-thread.test.ts: ok');