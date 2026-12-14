import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCreateBlogDraftBody } from '@/lib/blog/ops-payload';
import { resolveBlueskyTextForNewDraft } from '@/lib/blog/bluesky-draft';
import { blueskyFieldsForPublishedWebhook } from '@/lib/blog/published-webhook-payload';
import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { normalizeBlueskyText } from '@/lib/blog/text-limits';
import { spawnSync } from 'node:child_process';

const base = {
  slug: 'test-innlegg',
  title: 'Tittel',
  excerpt: 'Kort ingress',
  body_md: 'Avsnitt',
};

assert.equal(isMilestoneBlogSourceEvent('milestone:abc'), true);
assert.equal(isMilestoneBlogSourceEvent('about:x'), false);

const nonMilestone = parseCreateBlogDraftBody(base);
assert.equal(nonMilestone.ok, true);
if (nonMilestone.ok) {
  assert.equal(nonMilestone.input.bluesky_text, 'Kort ingress');
}

const milestone = parseCreateBlogDraftBody({
  ...base,
  source_event: 'milestone:vei-2026-q1',
});
assert.equal(milestone.ok, true);
if (milestone.ok) {
  assert.equal(milestone.input.bluesky_text, '');
}

const milestoneExplicit = parseCreateBlogDraftBody({
  ...base,
  source_event: 'milestone:vei-2026-q1',
  bluesky_text: 'Egen tekst',
});
assert.equal(milestoneExplicit.ok, true);
if (milestoneExplicit.ok) {
  assert.equal(milestoneExplicit.input.bluesky_text, 'Egen tekst');
}

assert.equal(resolveBlueskyTextForNewDraft('ingress', null, 'milestone:x'), '');
assert.equal(resolveBlueskyTextForNewDraft('ingress', '', 'forklart:evt'), '');
assert.equal(resolveBlueskyTextForNewDraft('ingress', undefined, null), 'ingress');

assert.equal(normalizeBlueskyText('ingress', ''), '');
assert.equal(normalizeBlueskyText('ingress', null), '');

const cmsSocialTest = spawnSync(
  'npx',
  ['tsx', 'src/hooks/validatePostText.test.ts'],
  { cwd: join(process.cwd(), 'cms'), stdio: 'inherit', env: process.env },
);
assert.equal(cmsSocialTest.status, 0, 'cms validatePostText.test.ts failed');

const explicitEmptyOps = parseCreateBlogDraftBody({
  ...base,
  bluesky_text: '',
});
assert.equal(explicitEmptyOps.ok, true);
if (explicitEmptyOps.ok) {
  assert.equal(explicitEmptyOps.input.bluesky_text, '');
}

const offWebhook = blueskyFieldsForPublishedWebhook('');
assert.equal(offWebhook.shareOnBluesky, false);
assert.equal(offWebhook.blueskyText, '');

const onWebhook = blueskyFieldsForPublishedWebhook('  Hei  ');
assert.equal(onWebhook.shareOnBluesky, true);
assert.equal(onWebhook.blueskyText, 'Hei');

const postPublishSrc = readFileSync(
  join(process.cwd(), 'cms/src/hooks/postPublish.ts'),
  'utf8',
);
assert.match(postPublishSrc, /shareOnBluesky/);

console.log('lib/blog/bluesky-draft.test.ts ok');