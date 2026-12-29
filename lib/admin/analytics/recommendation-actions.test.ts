import assert from 'node:assert/strict';
import {
  capRecommendationActions,
  looksLikeErrorRecommendation,
  mapRecommendationActions,
  mapRecommendationActionsFallback,
  parseIssueIdFromPublicPath,
  parsePoliticianIdFromPublicPath,
} from '@/lib/admin/analytics/recommendation-actions';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import type { AdminRecommendationItem } from '@/lib/admin/analytics/recommendations.types';
import { routes } from '@/lib/routes';

function baseItem(
  overrides: Partial<AdminRecommendationItem> & Pick<AdminRecommendationItem, 'kind'>,
): AdminRecommendationItem {
  return {
    title: 'Tittel',
    reason: 'Grunn',
    priority: 1,
    metrics: null,
    links: [],
    ref: null,
    ...overrides,
  };
}

assert.equal(parseIssueIdFromPublicPath('/saker/103102'), '103102');
assert.equal(parseIssueIdFromPublicPath('/dashboard/sak/200365'), '200365');
assert.equal(parsePoliticianIdFromPublicPath('/dashboard/politikere/ABC'), 'ABC');

const blogActions = mapRecommendationActions(
  baseItem({
    kind: 'blog_topic',
    links: [{ label: 'Artikkel', path: '/blogg/strompris' }],
  }),
);
assert.ok(blogActions.some((a) => a.type === 'link' && a.variant === 'primary' && a.href === '/api/admin/cms-sso'));
assert.ok(
  blogActions.some(
    (a) => a.type === 'link' && a.variant === 'secondary' && a.href === '/blogg/strompris',
  ),
);
assert.ok(blogActions.length <= 2);

const blogNoLinks = mapRecommendationActions(baseItem({ kind: 'blog_topic' }));
assert.ok(blogNoLinks.some((a) => a.label === 'Skriv blogginnlegg'));

const issueActions = mapRecommendationActions(
  baseItem({
    kind: 'issue',
    links: [{ label: 'Saken', path: '/saker/103102' }],
  }),
);
const issuePrimary = issueActions.find((a) => a.variant === 'primary');
assert.equal(issuePrimary?.type, 'link');
if (issuePrimary?.type === 'link') {
  assert.equal(issuePrimary.href, routes.adminSakPoll('103102'));
}

const issueFromRef = mapRecommendationActions(
  baseItem({
    kind: 'issue',
    links: [{ label: 'Utforsk', path: '/dashboard/utforsk' }],
    ref: { type: 'issue', id: '999001' },
  }),
);
assert.ok(
  issueFromRef.some(
    (a) => a.type === 'link' && a.variant === 'primary' && a.href === routes.adminSakPoll('999001'),
  ),
);
assert.ok(!issueFromRef.some((a) => a.label === 'Opprett avstemning'));

const aggregateSaker = mapRecommendationActions(
  baseItem({
    kind: 'issue',
    title: 'Sakssider samlet',
    links: [{ label: 'Saker', path: '/dashboard/saker' }],
  }),
);
assert.ok(
  aggregateSaker.some((a) => a.type === 'link' && a.label === 'Se terskelkandidater'),
);
assert.ok(!aggregateSaker.some((a) => a.label === 'Opprett avstemning'));
assert.ok(
  !aggregateSaker.some(
    (a) => a.type === 'link' && a.href === adminHubRoutes.innhold.sak,
  ),
);
const aggregateHrefs = aggregateSaker
  .filter((a): a is Extract<typeof a, { type: 'link' }> => a.type === 'link')
  .map((a) => a.href);
assert.equal(new Set(aggregateHrefs).size, aggregateHrefs.length);

const politicianConcrete = mapRecommendationActions(
  baseItem({
    kind: 'politician',
    links: [{ label: 'Profil', path: '/dashboard/politikere/1' }],
  }),
);
assert.ok(
  politicianConcrete.some(
    (a) => a.type === 'link' && a.variant === 'primary' && a.href === routes.politiker('1'),
  ),
);
assert.ok(!politicianConcrete.some((a) => a.label === 'Sjekk i valgomat'));

const politicianAggregate = mapRecommendationActions(
  baseItem({
    kind: 'politician',
    title: 'Politikersider samlet',
    links: [{ label: 'Oversikt', path: '/dashboard/politikere' }],
  }),
);
assert.deepEqual(
  politicianAggregate.map((a) => a.type === 'link' && a.label),
  ['Åpne siden'],
);
assert.ok(!politicianAggregate.some((a) => a.label === 'Sjekk i valgomat'));

const trendDebate = mapRecommendationActions(
  baseItem({
    kind: 'trend',
    links: [{ label: 'Debatt', path: '/dashboard/folkets-meninger' }],
  }),
);
assert.ok(
  trendDebate.some(
    (a) => a.type === 'link' && a.label === 'Åpne debattutkast' && a.href === routes.adminResearchDebateDrafts,
  ),
);
assert.ok(!trendDebate.some((a) => a.label === 'Administrer meninger'));

const trendGeneric = mapRecommendationActions(baseItem({ kind: 'trend' }));
assert.ok(trendGeneric.some((a) => a.type === 'stat_tab' && a.tab === 'trafikk-innhold'));

const errorLike = mapRecommendationActions(
  baseItem({
    kind: 'trend',
    title: 'Mange 404-feil',
    reason: 'Traefik viser økning i 4xx.',
    links: [{ label: 'Feil', path: '/blogg' }],
  }),
);
assert.ok(
  errorLike.some(
    (a) =>
      a.type === 'link' &&
      a.label === 'Se feil' &&
      a.href.includes('#admin-drift-glitchtip'),
  ),
);

const notErrorItem = baseItem({
  kind: 'issue',
  title: 'Mulig feilprioritering i kalenderen',
  reason: 'Dette er ikke feil i systemet, men lav synlighet.',
  links: [{ label: 'Saker', path: '/dashboard/saker' }],
});
assert.equal(looksLikeErrorRecommendation(notErrorItem), false);
const notErrorProse = mapRecommendationActions(notErrorItem);
assert.ok(notErrorProse.some((a) => a.label === 'Se terskelkandidater'));
assert.ok(!notErrorProse.some((a) => a.type === 'stat_tab' && a.tab === 'ytelse-seo'));

const fallback = mapRecommendationActionsFallback([]);
assert.equal(fallback[0]?.type, 'stat_tab');
assert.equal(fallback[0]?.type === 'stat_tab' ? fallback[0].tab : null, 'trafikk-innhold');

const fallbackWithLink = mapRecommendationActionsFallback([{ label: 'Side', path: '/blogg' }]);
assert.ok(fallbackWithLink.some((a) => a.type === 'link' && a.href === '/blogg'));

assert.equal(
  capRecommendationActions([
    { type: 'link', label: 'A', href: '/a', variant: 'primary' },
    { type: 'link', label: 'B', href: '/b', variant: 'secondary' },
    { type: 'link', label: 'C', href: '/c', variant: 'secondary' },
  ]).length,
  2,
);

console.log('recommendation-actions.test.ts: ok');