import assert from 'node:assert/strict';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import {
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
} from '@/lib/admin/publishing-studio/channels';

async function run() {
  const composed = await composeSomeMotorPost({
    channel: 'x',
    linkUrl: 'https://www.folkets-meninger.no/sak/103102',
    deterministicTemplate:
      'Justiskomiteen har åpnet skriftlig høring om politibudsjett. Frist for innspill er 12. januar 2027.',
    llmFactsBlock: 'Komité: Justiskomiteen. Frist 2027-01-12.',
    skipLlm: true,
  });

  const length = effectiveSomeTextLength('x', composed.composedPreview);
  assert.ok(length <= SOME_CHANNEL_CHAR_LIMITS.x);
  assert.match(composed.bodyText, /Justiskomiteen/);

  console.log('lib/admin/publishing-studio/some-motor/compose-post.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});