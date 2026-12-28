import assert from 'node:assert/strict';
import {
  extractSakIdFromStortingetUrl,
  parsePrpPath,
  resolveStortingetLinksFromHrefs,
} from '@/lib/blog/post-update-stortinget-links';

const prp10 = parsePrpPath('/no/id/PRP/10/20262027/000');
assert.deepEqual(prp10, { propNumber: 10, sessionStart: 2026, sessionEnd: 2027 });

assert.equal(
  extractSakIdFromStortingetUrl(
    'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200518',
  ),
  '200518',
);

void (async () => {
const prpResolve = async (href: string) => {
  if (href.includes('/PRP/10/')) return '200518';
  if (href.includes('/PRP/1/20262027/BFD')) return '200111';
  return null;
};

const prop10 = await resolveStortingetLinksFromHrefs({
  hrefs: ['https://www.stortinget.no/id/PRP/10/20262027/000'],
  relatedSakIds: ['200518'],
  relatedHoringIds: [],
  sakDetails: [{ id: 200518, henvisning: 'Prop. 10 L (2026–2027)' }],
  resolvePrpHref: prpResolve,
});
assert.equal(prop10.prpMapsToPostDocument, true);
assert.equal(prop10.matchesPostSak, true);
assert.equal(prop10.foreignSakLink, false);

const bfdCorrect = await resolveStortingetLinksFromHrefs({
  hrefs: ['https://www.stortinget.no/id/PRP/1/20262027/BFD'],
  relatedSakIds: ['200111'],
  relatedHoringIds: [],
  sakDetails: [{ id: 200111, henvisning: 'Prop. 1 S (2026–2027)' }],
  resolvePrpHref: prpResolve,
});
assert.equal(bfdCorrect.matchesPostSak, true);
assert.equal(bfdCorrect.foreignSakLink, false);

const bfdWrongPost = await resolveStortingetLinksFromHrefs({
  hrefs: ['https://www.stortinget.no/id/PRP/1/20262027/BFD'],
  relatedSakIds: ['200222'],
  relatedHoringIds: [],
  sakDetails: [{ id: 200222, henvisning: 'Prop. 1 S (2026–2027)' }],
  resolvePrpHref: prpResolve,
});
assert.equal(bfdWrongPost.matchesPostSak, false);
assert.equal(bfdWrongPost.prpMapsToPostDocument, false);
assert.equal(bfdWrongPost.foreignSakLink, true);

console.log('post-update-stortinget-links.test.ts: ok');
})();