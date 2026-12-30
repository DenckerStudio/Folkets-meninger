import assert from 'node:assert/strict';
import { buildDebateSummaryDrafts } from '@/lib/research/debate-summaries/build-drafts';
import { buildDebateDraftRerenderPatch } from '@/lib/research/debate-summaries/rerender-draft-patches';
import { resolveStandpointStanceFromLabel } from '@/lib/research/debate-summaries/standpoint-stance';

const PKG = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const TOPIC = '00000000-0000-4000-8000-000000000101';

const standpointsN8nLabels = [
  {
    label: 'Flyktningers bevegelsesfrihet – argumenter for',
    approx_comment_count: 'ca. 30',
    arguments_for: [{ text: 'Kommunene får bedre råderom uten flyktningregningen' }],
    arguments_against: [],
  },
  {
    label: 'Flyktningers bevegelsesfrihet — argumenter mot',
    approx_comment_count: 'ca. 25',
    arguments_for: [],
    arguments_against: [{ text: 'Undergraver flyktningers rett til fri bevegelighet' }],
  },
  {
    label: 'Flyktningers bevegelsesfrihet - nyanserte syn',
    approx_comment_count: 'ca. 20',
    arguments_for: [{ text: 'Trenger nasjonal finansiering av integrering' }],
    arguments_against: [],
  },
];

assert.equal(resolveStandpointStanceFromLabel(standpointsN8nLabels[2].label), 'nuanced');

const built = buildDebateSummaryDrafts({
  packageId: PKG,
  themeHint: 'Flyktningers bevegelsesfrihet og kommuners økonomi',
  sakCandidates: [],
  input: {
    research_topic_id: TOPIC,
    reddit_signal_id: null,
    period_start: '2026-12-08',
    period_end: '2026-12-14',
    analyzed_comment_count: 85,
    standpoints: standpointsN8nLabels,
  },
});

const legacyPatch = buildDebateDraftRerenderPatch('folkets_mening', built);
assert.ok(legacyPatch);
assert.equal(legacyPatch.title, built.blog.title);
assert.doesNotMatch(legacyPatch.title, /— for/i);
assert.equal(legacyPatch.opinion_stance, null);
assert.match(legacyPatch.body_md, /### Mot forslaget/);
assert.match(legacyPatch.body_md, /### Nyansert syn/);
assert.match(legacyPatch.body_md, /Undergraver flyktningers rett/);
assert.match(legacyPatch.body_md, /Trenger nasjonal finansiering/);

const points = legacyPatch.opinion_points ?? [];
assert.ok(points.some((p) => p.stance === 'for'));
assert.ok(points.some((p) => p.stance === 'imot'));
assert.equal(points.some((p) => p.text.includes('Trenger nasjonal')), false);

const forPatch = buildDebateDraftRerenderPatch('folkets_mening_for', built);
assert.ok(forPatch);
assert.match(forPatch.title, /— for|debatt for/i);
assert.equal(forPatch.opinion_stance, 'for');
assert.doesNotMatch(forPatch.body_md, /### Nyansert syn/);

console.log('lib/research/debate-summaries/rerender-draft-patches.test.ts ok');