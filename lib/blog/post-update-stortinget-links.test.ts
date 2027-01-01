import assert from 'node:assert/strict';
import {
  extractSakIdFromStortingetUrl,
  extractHoringIdFromStortingetUrl,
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

const base = 'https://www.stortinget.no';
const detail = '/no/Hva-skjer-pa-Stortinget/Horing/horing/';
const hearing = base + detail + '?h=10006048';
const listing = base + '/no/Hva-skjer-pa-Stortinget/Horing/?p=10006048';
const sakPath = '/no/Saker-og-publikasjoner/Saker/Sak/';
assert.equal(extractHoringIdFromStortingetUrl(hearing), '10006048');
assert.equal(extractSakIdFromStortingetUrl(hearing), null);
assert.equal(extractSakIdFromStortingetUrl(listing), null);
for (const href of [
  listing,
  base + detail + '?p=10006048',
  base + detail + '?h=100060480#h=10006048',
  base + detail + '?h=10006048&h=10006057',
  base + detail + 'unrelated?h=10006048',
  base + '/other/?ref=' + encodeURIComponent(hearing),
  'https://www.stortinget.no.evil.invalid' + detail + '?h=10006048',
  'https://evil.invalid@www.stortinget.no' + detail + '?h=10006048',
  'http://www.stortinget.no' + detail + '?h=10006048',
  'https://www.stortinget.no:8443' + detail + '?h=10006048',
]) {
  assert.notEqual(extractHoringIdFromStortingetUrl(href), '10006048', href);
}
for (const href of [
  listing,
  'https://www.stortinget.no.evil.invalid' + sakPath + '?p=200518',
  base + sakPath + '?p=200518&p=200111',
  base + sakPath + 'unrelated?p=200518',
  base + sakPath + '?other=foo%26p%3D200518',
]) {
  assert.equal(extractSakIdFromStortingetUrl(href), null, href);
}

void (async () => {
const checkHearing = (hrefs: string[]) => resolveStortingetLinksFromHrefs({
  hrefs, relatedSakIds: ['200518'], relatedHoringIds: ['10006048'], sakDetails: [],
  resolvePrpHref: async () => { throw new Error('untrusted PRP must not be resolved'); },
});
assert.deepEqual(await checkHearing([hearing]), { matchesPostSak: false, matchesPostHoring: true, prpMapsToPostDocument: false, foreignSakLink: false });
assert.deepEqual(await checkHearing([listing, base + detail + '?h=100060480', 'https://not-stortinget.no/id/PRP/10/20262027/000']), { matchesPostSak: false, matchesPostHoring: false, prpMapsToPostDocument: false, foreignSakLink: false });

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