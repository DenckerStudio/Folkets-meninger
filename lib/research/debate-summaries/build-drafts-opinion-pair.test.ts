import assert from 'node:assert/strict';
import { buildDebateSummaryDrafts } from '@/lib/research/debate-summaries/build-drafts';

const built = buildDebateSummaryDrafts({
  packageId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  themeHint: 'Formuesskatt',
  sakCandidates: [],
  input: {
    research_topic_id: '00000000-0000-4000-8000-000000000101',
    reddit_signal_id: null,
    period_start: '2026-12-08',
    period_end: '2026-12-14',
    standpoints: [
      {
        label: 'Høyere formuesskatt',
        approx_comment_count: 'ca. 20',
        arguments_for: [{ text: 'Mer rettferdig fordeling av velstand' }],
        arguments_against: [{ text: 'Kan svekke næringslivets investeringer' }],
      },
    ],
  },
});

assert.equal(built.folketsMeningFor.stance, 'for');
assert.equal(built.folketsMeningImot.stance, 'imot');
assert.notEqual(built.folketsMeningFor.title, built.folketsMeningImot.title);
assert.equal(built.blog.title, 'Formuesskatt');
assert.doesNotMatch(built.folketsMeningFor.body, /Argumenter for/);
assert.match(built.folketsMeningFor.body, /## For forslaget/);
assert.match(built.folketsMeningImot.body, /## Mot forslaget/);

console.log('lib/research/debate-summaries/build-drafts-opinion-pair.test.ts ok');