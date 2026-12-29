import assert from 'node:assert/strict';
import {
  isAdminStatistikkTabId,
  resolveAdminStatistikkTabId,
  statistikkShouldOpenDriftSection,
} from '@/lib/admin/analytics/statistikk-tabs';

assert.equal(resolveAdminStatistikkTabId(null), 'trafikk-innhold');
assert.equal(resolveAdminStatistikkTabId('oversikt'), 'trafikk-innhold');
assert.equal(resolveAdminStatistikkTabId('trafikk'), 'trafikk-innhold');
assert.equal(resolveAdminStatistikkTabId('umami'), 'trafikk-innhold');
assert.equal(resolveAdminStatistikkTabId('deling'), 'engasjement');
assert.equal(resolveAdminStatistikkTabId('feil'), 'trafikk-innhold');
assert.equal(resolveAdminStatistikkTabId('eksport'), 'eksport');
assert.equal(resolveAdminStatistikkTabId('engasjement'), 'engasjement');

assert.ok(isAdminStatistikkTabId('ytelse-seo'));
assert.equal(statistikkShouldOpenDriftSection('verktoy', null), false);
assert.equal(statistikkShouldOpenDriftSection('trafikk', 'oppetid'), false);
assert.equal(statistikkShouldOpenDriftSection('trafikk-innhold', null), false);

console.log('lib/admin/analytics/statistikk-tabs.test.ts: ok');