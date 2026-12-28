import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExternalArticleLinking } from '@/lib/blog/post-update-external-verify';
import { parseExternalArticleHtml } from '@/lib/blog/post-update-html-article';
import { resolveStortingetLinksFromHrefs } from '@/lib/blog/post-update-stortinget-links';

void (async () => {
const prop10Fixture = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-10-l-article-header.html'),
  'utf8',
);
const parsedProp10 = parseExternalArticleHtml(prop10Fixture);
const trustedProp10 = ['Prop. 10 L (2026-2027)'];
const sakProp10 = [{ id: 200132, henvisning: 'Prop. 10 L (2026–2027)' }];

const linksProp10 = await resolveStortingetLinksFromHrefs({
  hrefs: parsedProp10.hrefs,
  relatedSakIds: ['200132'],
  relatedHoringIds: [],
  sakDetails: sakProp10,
  resolvePrpHref: async () => null,
});

const okProp10 = evaluateExternalArticleLinking({
  articleHtml: prop10Fixture,
  parsed: parsedProp10,
  trustedDocs: trustedProp10,
  linkResolution: linksProp10,
});
assert.equal(okProp10.ok, true);

const wrongSubject = evaluateExternalArticleLinking({
  articleHtml: '<html><main><h1>Prop. 99 L (2026-2027)</h1></main></html>',
  parsed: parseExternalArticleHtml('<html><main><h1>Prop. 99 L (2026-2027)</h1></main></html>'),
  trustedDocs: trustedProp10,
  linkResolution: {
    matchesPostSak: false,
    matchesPostHoring: false,
    prpMapsToPostDocument: false,
    foreignSakLink: false,
  },
});
assert.equal(wrongSubject.ok, false);
if (!wrongSubject.ok) assert.equal(wrongSubject.certainty, 'mismatch');

const prpResolve = async (href: string) => {
  if (href.includes('/PRP/10/')) return '200132';
  if (href.includes('/PRP/1/20262027/BFD')) return '200111';
  return null;
};

const prpLink = await resolveStortingetLinksFromHrefs({
  hrefs: parsedProp10.hrefs.concat('https://www.stortinget.no/id/PRP/10/20262027/000'),
  relatedSakIds: ['200132'],
  relatedHoringIds: [],
  sakDetails: sakProp10,
  resolvePrpHref: prpResolve,
});
assert.equal(prpLink.prpMapsToPostDocument, true);
assert.equal(prpLink.foreignSakLink, false);

const bfdHtml = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-bfd-prop-1-s.html'),
  'utf8',
);
const parsedBfd = parseExternalArticleHtml(bfdHtml);
const trustedProp1S = ['Prop. 1 S (2026-2027)'];

const bfdCorrect = await resolveStortingetLinksFromHrefs({
  hrefs: parsedBfd.hrefs,
  relatedSakIds: ['200111'],
  relatedHoringIds: [],
  sakDetails: [{ id: 200111, henvisning: 'Prop. 1 S (2026–2027)' }],
  resolvePrpHref: prpResolve,
});
const okBfd = evaluateExternalArticleLinking({
  articleHtml: bfdHtml,
  parsed: parsedBfd,
  trustedDocs: trustedProp1S,
  linkResolution: bfdCorrect,
});
assert.equal(okBfd.ok, true);

const bfdWrong = await resolveStortingetLinksFromHrefs({
  hrefs: parsedBfd.hrefs,
  relatedSakIds: ['200222'],
  relatedHoringIds: [],
  sakDetails: [{ id: 200222, henvisning: 'Prop. 1 S (2026–2027)' }],
  resolvePrpHref: prpResolve,
});
const blockedBfd = evaluateExternalArticleLinking({
  articleHtml: bfdHtml,
  parsed: parsedBfd,
  trustedDocs: trustedProp1S,
  linkResolution: bfdWrong,
});
assert.equal(blockedBfd.ok, false);
if (!blockedBfd.ok) {
  assert.equal(blockedBfd.certainty, 'uncertain');
  assert.match(blockedBfd.reason, /annen sak/iu);
}

console.log('post-update-external-verify.test.ts: ok');
})();