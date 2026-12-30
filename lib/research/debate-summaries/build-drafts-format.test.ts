import assert from 'node:assert/strict';
import {
  buildDebateSummaryDrafts,
  buildDebateSummaryIntroSentence,
} from '@/lib/research/debate-summaries/build-drafts';
import { dedupeDebateArgumentTexts } from '@/lib/research/debate-summaries/argument-dedupe';
import { resolveStandpointStanceFromLabel } from '@/lib/research/debate-summaries/standpoint-stance';
import { resolveDebateDraftTopicTitle } from '@/lib/research/debate-summaries/topic-title';
import { parseUpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';

const PKG = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const TOPIC = '00000000-0000-4000-8000-000000000101';

const baseInput = {
  research_topic_id: TOPIC,
  reddit_signal_id: null,
  period_start: '2026-12-08',
  period_end: '2026-12-14',
  analyzed_comment_count: 85,
  standpoints: [
    {
      label: 'For forslaget',
      approx_comment_count: 'ca. 30',
      stance: 'for' as const,
      arguments_for: [
        { text: 'Kommunene får bedre råderom ved å slippe flyktningkostnader' },
        { text: 'Bedre råderom for kommunene uten flyktningregningen' },
        { text: 'Mer rettferdig fordeling av integreringskostnadene' },
      ],
      arguments_against: [],
    },
    {
      label: 'Mot forslaget',
      approx_comment_count: 'ca. 25',
      stance: 'against' as const,
      arguments_for: [],
      arguments_against: [
        { text: 'Undergraver flyktningers rett til fri bevegelighet i Norge' },
        { text: 'Kan ramme sårbare grupper som trenger nettverk i byene' },
      ],
    },
    {
      label: 'Nyansert syn',
      approx_comment_count: 'ca. 20',
      stance: 'nuanced' as const,
      arguments_for: [
        { text: 'Trenger nasjonal finansiering, ikke bare kommunalt straffespark' },
      ],
      arguments_against: [],
    },
  ],
};

const built = buildDebateSummaryDrafts({
  packageId: PKG,
  themeHint: 'Flyktningers bevegelsesfrihet og kommuners økonomi',
  sakCandidates: [],
  input: {
    ...baseInput,
    title: 'AI-tittel som ikke skal brukes når tema finnes',
  },
});

assert.equal(built.blog.title, 'Flyktningers bevegelsesfrihet og kommuners økonomi');
assert.equal(built.folketsMeningFor.title.startsWith('Flyktningers'), true);
assert.doesNotMatch(built.blog.excerpt, /For forslaget/i);
assert.match(
  built.blog.body_md,
  /Oppsummert fra debatt på nett, basert på ca\. 85 kommentarer\./,
);
assert.doesNotMatch(built.blog.body_md, /ca\. 30/);
assert.doesNotMatch(built.blog.body_md, /\*\*Argumenter for:\*\*/);
assert.doesNotMatch(built.blog.body_md, /\*\*Argumenter mot:\*\*/);
assert.doesNotMatch(built.blog.body_md, /^For:\s*$/m);
assert.match(built.blog.body_md, /### For forslaget/);
assert.match(built.blog.body_md, /### Mot forslaget/);
assert.match(built.blog.body_md, /### Nyansert syn/);
assert.match(built.blog.body_md, /Trenger nasjonal finansiering/);
assert.doesNotMatch(built.blog.body_md, /innlegg/i);

const forCount = built.folketsMeningFor.points.length;
assert.ok(forCount <= 5);
assert.equal(
  dedupeDebateArgumentTexts([
    'Kommunene får bedre råderom',
    'Kommunene får bedre råderom.',
    'Helt annet argument om skole',
  ]).length,
  2,
);

assert.equal(resolveStandpointStanceFromLabel('Mot forslaget'), 'against');

const legacyBuilt = buildDebateSummaryDrafts({
  packageId: PKG,
  themeHint: null,
  sakCandidates: [],
  input: {
    ...baseInput,
    standpoints: [
      {
        label: 'For forslaget',
        approx_comment_count: 'ca. 30',
        arguments_for: [{ text: 'Argument en for endringen i praksis her' }],
        arguments_against: [],
      },
    ],
    title: 'Flyktningers bevegelsesfrihet og kommuners økonomi',
  },
});

assert.equal(legacyBuilt.blog.title, 'Flyktningers bevegelsesfrihet og kommuners økonomi');

assert.equal(buildDebateSummaryIntroSentence(null), 'Oppsummert fra debatt på nett. Under følger et utvalg av hovedargumentene.');

assert.doesNotMatch(
  buildDebateSummaryDrafts({
    packageId: PKG,
    themeHint: 'For forslaget',
    sakCandidates: [],
    input: {
      ...baseInput,
      title: 'Flyktningers bevegelsesfrihet og kommuners økonomi',
      standpoints: baseInput.standpoints.slice(0, 1),
    },
  }).blog.title.toLowerCase(),
  /^for forslaget$/,
);

assert.equal(
  resolveDebateDraftTopicTitle({
    themeHint: 'u/hacker kan ikke brukes',
    aiTitle: 'Tema fra AI som er trygt',
  }),
  'Tema fra AI som er trygt',
);

const withStanceField = parseUpsertDebateSummaryBody({
  research_topic_id: TOPIC,
  period_start: '2026-12-08',
  period_end: '2026-12-14',
  title: 'Et gyldig temanavn fra AI',
  standpoints: [
    {
      label: 'For forslaget',
      approx_comment_count: 'ca. 10',
      stance: 'for',
      arguments_for: [{ text: 'Et resonnerbart for-argument her' }],
    },
  ],
});
assert.equal(withStanceField.ok, true);

const redditTitle = parseUpsertDebateSummaryBody({
  ...baseInput,
  standpoints: [
    {
      ...baseInput.standpoints[0],
      label: 'debatt på reddit forum',
    },
  ],
});
assert.equal(redditTitle.ok, false);

assert.doesNotMatch(built.folketsMeningFor.body, /Argumenter for/);
assert.match(built.folketsMeningImot.body, /## Mot forslaget/);

console.log('lib/research/debate-summaries/build-drafts-format.test.ts ok');