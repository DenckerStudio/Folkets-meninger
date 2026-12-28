import assert from 'node:assert/strict';
import {
  parsePrpPath,
  resolveStortingetLinksFromHrefs,
} from '@/lib/blog/post-update-stortinget-links';

const prp10 = parsePrpPath('/no/id/PRP/10/20262027/000');
assert.deepEqual(prp10, { propNumber: 10, sessionStart: 2026, sessionEnd: 2027 });

const prp1 = parsePrpPath('/id/PRP/1/20262027/BFD');
assert.deepEqual(prp1, { propNumber: 1, sessionStart: 2026, sessionEnd: 2027 });

const links = resolveStortingetLinksFromHrefs({
  hrefs: ['https://www.stortinget.no/id/PRP/10/20262027/000'],
  relatedSakIds: [],
  relatedHoringIds: [],
  sakDetails: [{ id: 200518, henvisning: 'Prop. 10 L (2026–2027)' }],
});
assert.equal(links.prpMapsToPostDocument, true);

const prop1Shared = resolveStortingetLinksFromHrefs({
  hrefs: ['https://www.stortinget.no/id/PRP/1/20262027/BFD'],
  relatedSakIds: [],
  relatedHoringIds: [],
  sakDetails: [{ id: 999, henvisning: 'Prop. 99 L (2026–2027)' }],
});
assert.equal(prop1Shared.prpMapsToPostDocument, false);

console.log('post-update-stortinget-links.test.ts: ok');