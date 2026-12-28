import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExternalArticleLinking } from '@/lib/blog/post-update-external-verify';
import {
  buildDocumentRefSakIndexFromStortingetSaker,
  mergeDocumentRefSakIndexes,
} from '@/lib/blog/post-update-document-ref-uniqueness';
import { parseExternalArticleHtml } from '@/lib/blog/post-update-html-article';
import { resolveStortingetLinksFromHrefs } from '@/lib/blog/post-update-stortinget-links';

const stortingetRows = JSON.parse(
  readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/stortinget-saker-2026-ls-index.json'),
    'utf8',
  ),
) as Array<{ id: number; henvisning: string }>;
const unique2025Rows = JSON.parse(
  readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/stortinget-saker-2025-2026-unique.json'),
    'utf8',
  ),
) as Array<{ id: number; henvisning: string }>;
const documentRefIndex = mergeDocumentRefSakIndexes(
  buildDocumentRefSakIndexFromStortingetSaker(stortingetRows),
  buildDocumentRefSakIndexFromStortingetSaker(unique2025Rows),
);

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
    documentRefIndex,
    postSakIds: ['200132'],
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
    documentRefIndex,
    postSakIds: ['200132'],
  });
  assert.equal(wrongSubject.ok, false);
  if (!wrongSubject.ok) assert.equal(wrongSubject.certainty, 'mismatch');

  const prpResolve = async (href: string) => {
    if (href.includes('/PRP/10/')) return '200132';
    if (href.includes('/PRP/1/20262027/BFD')) return '200111';
    if (href.includes('/PRP/1/20262027/LS0')) return null;
    return null;
  };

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
    documentRefIndex,
    postSakIds: ['200111'],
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
    documentRefIndex,
    postSakIds: ['200222'],
  });
  assert.equal(blockedBfd.ok, false);

  const lsHtml = readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-1-ls.html'),
    'utf8',
  );
  const parsedLs = parseExternalArticleHtml(lsHtml);
  const trustedLs = ['Prop. 1 LS (2026-2027)'];

  const lsLinksOnlyText = await resolveStortingetLinksFromHrefs({
    hrefs: parsedLs.hrefs,
    relatedSakIds: ['200450'],
    relatedHoringIds: [],
    sakDetails: [{ id: 200450, henvisning: 'Prop. 1 LS (2026–2027)' }],
    resolvePrpHref: prpResolve,
  });
  const lsDraft = evaluateExternalArticleLinking({
    articleHtml: lsHtml,
    parsed: parsedLs,
    trustedDocs: trustedLs,
    linkResolution: lsLinksOnlyText,
    documentRefIndex,
    postSakIds: ['200450'],
  });
  assert.equal(lsDraft.ok, false);
  if (!lsDraft.ok) assert.equal(lsDraft.certainty, 'uncertain');

  const lsWrongSak = evaluateExternalArticleLinking({
    articleHtml: lsHtml,
    parsed: parsedLs,
    trustedDocs: trustedLs,
    linkResolution: lsLinksOnlyText,
    documentRefIndex,
    postSakIds: ['200451'],
  });
  assert.equal(lsWrongSak.ok, false);

  const lsWithSakLink = await resolveStortingetLinksFromHrefs({
    hrefs: parsedLs.hrefs.concat(
      'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200450',
    ),
    relatedSakIds: ['200450'],
    relatedHoringIds: [],
    sakDetails: [{ id: 200450, henvisning: 'Prop. 1 LS (2026–2027)' }],
    resolvePrpHref: prpResolve,
  });
  const lsOk = evaluateExternalArticleLinking({
    articleHtml: lsHtml,
    parsed: parsedLs,
    trustedDocs: trustedLs,
    linkResolution: lsWithSakLink,
    documentRefIndex,
    postSakIds: ['200450'],
  });
  assert.equal(lsOk.ok, true);

  const prop3LsHtml =
    '<html><main><header class="article-header"><h1>Prop. 3 LS (2026-2027)</h1></header></main></html>';
  const prop3Draft = evaluateExternalArticleLinking({
    articleHtml: prop3LsHtml,
    parsed: parseExternalArticleHtml(prop3LsHtml),
    trustedDocs: ['Prop. 3 LS (2026-2027)'],
    linkResolution: {
      matchesPostSak: false,
      matchesPostHoring: false,
      prpMapsToPostDocument: false,
      foreignSakLink: false,
    },
    documentRefIndex,
    postSakIds: ['200460'],
  });
  assert.equal(prop3Draft.ok, false);

  const prevSessionHtml =
    '<html><main><header class="article-header"><h1>Prop. 88 L (2025-2026)</h1><p>Prop. 88 L (2025-2026) vedtatt.</p></header></main></html>';
  const prevOk = evaluateExternalArticleLinking({
    articleHtml: prevSessionHtml,
    parsed: parseExternalArticleHtml(prevSessionHtml),
    trustedDocs: ['Prop. 88 L (2025-2026)'],
    linkResolution: {
      matchesPostSak: false,
      matchesPostHoring: false,
      prpMapsToPostDocument: false,
      foreignSakLink: false,
    },
    documentRefIndex,
    postSakIds: ['190001'],
  });
  assert.equal(prevOk.ok, true);

  const partialIndex = { ...documentRefIndex, indexTrust: 'partial' as const };
  const prevDraft = evaluateExternalArticleLinking({
    articleHtml: prevSessionHtml,
    parsed: parseExternalArticleHtml(prevSessionHtml),
    trustedDocs: ['Prop. 88 L (2025-2026)'],
    linkResolution: {
      matchesPostSak: false,
      matchesPostHoring: false,
      prpMapsToPostDocument: false,
      foreignSakLink: false,
    },
    documentRefIndex: partialIndex,
    postSakIds: ['190001'],
  });
  assert.equal(prevDraft.ok, false);

  console.log('post-update-external-verify.test.ts: ok');
})();