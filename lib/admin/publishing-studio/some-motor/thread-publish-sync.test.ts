import assert from 'node:assert/strict';
import {
  buildComposedPublishTexts,
  buildPublishChannelPlanFromDraft,
  mirrorBodyTextFromThreadParts,
} from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

const draftParts = [
  { partIndex: 0, bodyText: 'Første del med fakta.' },
  { partIndex: 1, bodyText: 'Andre del med mer fakta.' },
];

const plan = buildPublishChannelPlanFromDraft({
  channel: 'x',
  draftId: 'id',
  draftThreadParts: draftParts,
  preview: {
    body_text: 'Skal ignoreres som kilde',
    thread_parts: [
      { partIndex: 0, bodyText: 'Redigert del én.' },
      { partIndex: 1, bodyText: 'Redigert del to.' },
    ],
  },
  linkUrl: 'https://www.folkets-meninger.no/blogg/test',
  hashtags: ['#FolketsMeninger'],
});

assert.equal(plan.bodyText, 'Redigert del én.');
assert.equal(plan.threadParts[1]?.bodyText, 'Redigert del to.');
assert.notEqual(plan.threadParts[0]?.bodyText, 'Skal ignoreres som kilde');

const composed = buildComposedPublishTexts(plan);
assert.equal(composed.length, 2);
assert.match(composed[1] ?? '', /folkets-meninger\.no\/blogg\/test/);
assert.equal(mirrorBodyTextFromThreadParts(draftParts), 'Første del med fakta.');

console.log('lib/admin/publishing-studio/some-motor/thread-publish-sync.test.ts: ok');