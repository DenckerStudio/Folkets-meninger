import assert from 'node:assert/strict';
import {
  aggregateTopEntitiesFromRybbitPages,
  parsePoliticianIdFromDashboardPath,
  parseSakIdFromDashboardPath,
  politicianTrafficSectionTitle,
  resolvePoliticianTrafficLabelMode,
} from '@/lib/blog/about-suggestions-traffic.shared';

assert.equal(parsePoliticianIdFromDashboardPath('/dashboard/politikere/42'), '42');
assert.equal(parseSakIdFromDashboardPath('/dashboard/sak/issue-9'), 'issue-9');

const aggregated = aggregateTopEntitiesFromRybbitPages([
  { path: '/dashboard/politikere/a', pageviews: 10 },
  { path: '/dashboard/politikere/a', pageviews: 5 },
  { path: '/dashboard/politikere/b', pageviews: 20 },
  { path: '/dashboard/sak/s1', pageviews: 50 },
  { path: '/dashboard', pageviews: 100 },
]);

assert.equal(aggregated.politicians[0]?.id, 'b');
assert.equal(aggregated.politicians[0]?.pageviews, 20);
assert.equal(aggregated.saker[0]?.id, 's1');

assert.equal(
  politicianTrafficSectionTitle('besokt'),
  'Ukens mest besøkte politikere – og hvorfor',
);
assert.equal(
  politicianTrafficSectionTitle('sokt'),
  'Ukens mest søkte politikere – og hvorfor',
);

assert.equal(
  resolvePoliticianTrafficLabelMode({
    searchLogDataAvailable: true,
    leadingFromSearchLogs: true,
  }),
  'sokt',
);
assert.equal(
  resolvePoliticianTrafficLabelMode({
    searchLogDataAvailable: true,
    leadingFromSearchLogs: false,
  }),
  'besokt',
);

console.log('lib/blog/about-suggestions-traffic.shared.test.ts ok');