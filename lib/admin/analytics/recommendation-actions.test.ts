import assert from 'node:assert/strict';
import {
  mapRecommendationActions,
  mapRecommendationActionsFallback,
  parseIssueIdFromPublicPath,
  parsePoliticianIdFromPublicPath,
} from '@/lib/admin/analytics/recommendation-actions';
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

const politicianActions = mapRecommendationActions(
  baseItem({
    kind: 'politician',
    links: [{ label: 'Profil', path: '/dashboard/politikere/1' }],
  }),
);
assert.ok(
  politicianActions.some(
    (a) => a.type === 'link' && a.variant === 'primary' && a.href === routes.adminValgomatPartistandpunkt,
  ),
);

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

const trendGeneric = mapRecommendationActions(baseItem({ kind: 'trend' }));
assert.ok(trendGeneric.some((a) => a.type === 'stat_tab' && a.tab === 'trafikk'));

const errorLike = mapRecommendationActions(
  baseItem({
    kind: 'trend',
    title: 'Mange 404-feil',
    reason: 'Traefik viser økning i 4xx.',
    links: [{ label: 'Feil', path: '/blogg' }],
  }),
);
assert.ok(errorLike.some((a) => a.type === 'stat_tab' && a.tab === 'feil'));

const fallback = mapRecommendationActionsFallback([]);
assert.equal(fallback[0]?.type, 'stat_tab');
assert.equal(fallback[0]?.type === 'stat_tab' ? fallback[0].tab : null, 'trafikk');

const fallbackWithLink = mapRecommendationActionsFallback([{ label: 'Side', path: '/blogg' }]);
assert.ok(fallbackWithLink.some((a) => a.type === 'link' && a.href === '/blogg'));

console.log('recommendation-actions.test.ts: ok');