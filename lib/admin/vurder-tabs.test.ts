import assert from 'node:assert/strict';
import { adminReelDraftUrl } from '@/lib/admin/research/labels';
import { adminVurderHref, parseVurderTab } from '@/lib/admin/vurder-tabs';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

assert.equal(parseVurderTab(null), 'reels');
assert.equal(parseVurderTab(''), 'reels');
assert.equal(parseVurderTab('ukjent'), 'reels');
assert.equal(parseVurderTab('reels'), 'reels');
assert.equal(parseVurderTab('blogg'), 'blogg');
assert.equal(parseVurderTab('sammendrag'), 'sammendrag');
assert.equal(parseVurderTab('sak-utkast'), 'sak-utkast');
assert.equal(parseVurderTab('oversettelser'), 'oversettelser');

assert.equal(adminVurderHref('blogg'), `${adminHubRoutes.godkjenning}?type=blogginnlegg`);
assert.equal(
  adminVurderHref('reels', 'a b'),
  `${adminHubRoutes.godkjenning}?type=systemutkast&pollId=a+b`,
);
assert.equal(
  adminReelDraftUrl('poll-1'),
  `${adminHubRoutes.godkjenning}?type=systemutkast&pollId=poll-1`,
);

console.log('admin/vurder-tabs.test.ts: ok');