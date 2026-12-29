import assert from 'node:assert/strict';
import { composeSomeThreadParts } from '@/lib/admin/publishing-studio/some-motor/compose-thread';

const corpus = [
  'MDG-representanter foreslår forbud mot fossilreklame, blant annet for fossil energi og fossildrevne biler.',
  'Energi- og miljøkomiteen tilrår at forslaget ikke vedtas.',
  'Stortinget skal behandle saken 7. januar 2027.',
  'Mindretallet fra SV, Rødt og MDG støtter likevel et forbud.',
].join(' ');

const parts = composeSomeThreadParts({
  channel: 'bluesky',
  corpus,
  lead: corpus.split('.')[0] + '.',
  linkUrl: 'https://lenke.folkets-meninger.no/UVWFP',
  hashtags: ['#FolketsMeninger'],
});

assert.ok(parts.length >= 2 && parts.length <= 3);
for (const part of parts) {
  assert.ok(part.bodyText.length > 20);
  assert.match(part.bodyText, /[.!?]$/);
}

console.log('lib/admin/publishing-studio/some-motor/compose-thread.test.ts: ok');