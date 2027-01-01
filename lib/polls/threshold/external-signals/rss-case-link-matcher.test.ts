import assert from 'node:assert/strict';
import { createRssCaseMatcher, type RssCaseCatalogue, type RssCaseSignal } from './rss-case-link-matcher';

// Exact public case IDs/titles/references and publications verified against Stortinget's
// 2026-2027 session list and case detail. Article headlines/excerpts below are synthetic.
const gov = 'https://www.regjeringen.no/no/dokumenter/prop.-41-l-20262027/id3197545/';
const propLegacy = 'http://www.regjeringen.no/id/PRP202620270041000DDDEPIS';
const dok8 = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/';
const realCases = [
  { id: '200610', session: '2026-2027', title: 'Endringer i folketrygdloven (lovvalg og medlemskap i folketrygden for lokalt ansatte ved norske utenriksstasjoner)',
    reference: 'Prop. 41 L (2026-2027)', publicationUrls: [propLegacy, gov] },
  { id: '200614', session: '2026-2027', title: 'Representantforslag fra stortingsrepresentantene Marie Sneve Martinussen, Mímir Kristjánsson og Terje Kollbotn om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
    shortTitle: 'Representantforslag om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
    reference: 'Dokument 8:90 S (2026-2027)', publicationUrls: [dok8] },
  { id: '200310', session: '2025-2026', title: 'Representantforslag om konflikt mellom reindrift og jordbruk i Tufsingdalen samt oppfølging av Fosen-dommen',
    reference: 'Dokument 8:290 S (2025-2026)', publicationUrls: [] },
];
const catalogue: RssCaseCatalogue = {
  cases: realCases, completeSessions: ['2026-2027', '2025-2026'], titleCatalogueComplete: true, publicationCatalogueComplete: true,
  eligibleCaseIds: ['200610', '200614'],
};
const match = createRssCaseMatcher(catalogue);
const rssUrl = 'https://example.no/artikkel';
const signal = (headline: string, mainText?: string, citationUrls: string[] = []): RssCaseSignal => ({
  url: rssUrl, headline, ...(mainText ? { article: { sourceUrl: rssUrl, mainText, citationUrls } } : {}),
});
const officialCase = (id: string) => `https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${id}`;
const exactCase = match({ url: officialCase('200610'), headline: 'Nytt lovforslag' });
assert.equal(exactCase.decision, 'exact_case_url');
assert.ok('issueId' in exactCase && exactCase.issueId === '200610');
assert.equal(exactCase.autoLink, false);
assert.equal(exactCase.reviewOnly, true);
assert.equal(match(signal('Nyhet', 'I artikkelen omtales en sak.', [officialCase('200614')])).decision, 'exact_case_url');
assert.equal(match({ url: 'https://data.stortinget.no/eksport/sak?sakid=200614&format=json', headline: 'Sak' }).decision, 'exact_case_url');
assert.equal(match({ url: 'https://data.stortinget.no/eksport/sak?sakid=200614&sakid=200610', headline: 'Sak' }).decision, 'hold');
assert.equal(match({ url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200610&p=200614', headline: 'Sak' }).decision, 'hold');
assert.equal(match({ url: 'https://www.stortinget.no.evil.example/no/Saker-og-publikasjoner/Saker/Sak/?p=200610', headline: 'Sak' }).decision, 'unmatched');
assert.equal(match({ url: 'https://example.no/?target=' + encodeURIComponent(officialCase('200610')), headline: 'Sak' }).decision, 'unmatched');
assert.equal(match({ url: officialCase('200310'), headline: 'Sak' }).decision, 'hold');

const prop = match(signal('Forslaget er lagt frem', 'Artikkelen omtaler et lovforslag. Prop. 41 L (2026–2027).', [gov + '?ch=7']));
assert.equal(prop.decision, 'exact_publication_url');
assert.ok('issueId' in prop && prop.issueId === '200610');
assert.ok('evidence' in prop && prop.evidence.some(item => item.kind === 'document_reference'));
assert.equal(match({ url: 'https://www.regjeringen.no/id/PRP202620270041000DDDEPIS', headline: 'Forslag' }).decision, 'exact_publication_url');
assert.equal(match({ url: dok8, headline: 'Representantforslag' }).decision, 'exact_publication_url');
assert.equal(match({ url: 'https://data.stortinget.no/eksport/publikasjon?publikasjonid=dok8-202627-090s&format=html', headline: 'Dokument' }).decision, 'exact_publication_url');
assert.equal(match({ url: 'https://data.stortinget.no/eksport/publikasjon?publikasjonid=dok8-202627-090s&publikasjonid=prop-202627-041l', headline: 'Dokument' }).decision, 'hold');

const reference = match(signal('Dokument 8:90 S (2026–2027) til behandling'));
assert.equal(reference.decision, 'exact_reference');
assert.ok('issueId' in reference && reference.issueId === '200614');
assert.equal(match(signal('Representantforslag 90 S (2026–2027)')).decision, 'exact_reference');
for (const partial of ['Dokument 8:90 S', 'Prop. 41 L', 'Prop. 41 L (2025-2026)', 'Dokument 8:900 S (2026-2027)']) {
  assert.equal(match(signal(partial)).decision, 'hold');
}
assert.equal(match(signal('Prop. 41 L (2026-2027) og Dokument 8:90 S (2026-2027)')).decision, 'hold');
assert.equal(match(signal('Prop. 41 L (2026-2027)', 'Hovedtekst.', [officialCase('200614')])).decision, 'hold');
assert.equal(match(signal('Prop. 41 L (2026-2027)', 'Hovedtekst.', [officialCase('200610'), officialCase('200614')])).decision, 'hold');

const partialCatalogue = createRssCaseMatcher({ ...catalogue, completeSessions: [], titleCatalogueComplete: false });
assert.equal(partialCatalogue(signal('Prop. 41 L (2026-2027)')).decision, 'hold');
assert.equal(partialCatalogue({ url: officialCase('200610'), headline: 'Sak' }).decision, 'exact_case_url');
assert.equal(partialCatalogue({ url: gov, headline: 'Prop' }).decision, 'hold');
const incompletePublications = createRssCaseMatcher({ ...catalogue, publicationCatalogueComplete: false });
assert.equal(incompletePublications({ url: gov, headline: 'Prop' }).decision, 'hold');
assert.equal(incompletePublications(signal('Prop. 41 L (2026-2027)')).decision, 'exact_reference');
const missingPublicationRows = createRssCaseMatcher({
  ...catalogue, cases: realCases.map(row => row.id === '200310' ? { ...row, publicationUrls: undefined } : row),
});
assert.equal(missingPublicationRows({ url: gov, headline: 'Prop' }).decision, 'hold');
const invalidPublicationRows = createRssCaseMatcher({
  ...catalogue, cases: realCases.map(row => row.id === '200310' ? { ...row, publicationUrls: ['https://untrusted.example/document'] } : row),
});
assert.equal(invalidPublicationRows({ url: gov, headline: 'Prop' }).decision, 'hold');

const shared = createRssCaseMatcher({
  ...catalogue,
  cases: [...realCases, { ...realCases[0], id: '200999', title: 'En annen sak med samme dokument' }],
});
assert.equal(shared(signal('Prop. 41 L (2026-2027)')).decision, 'hold');
assert.equal(shared({ url: gov, headline: 'Forslag' }).decision, 'hold');

const title = 'Medlemskap i folketrygden for lokalt ansatte ved norske utenriksstasjoner';
assert.equal(match(signal(title)).decision, 'unmatched'); // headline alone is never enough
const titleCandidate = match(signal(title, 'Vi undersøker medlemskap i folketrygden for lokalt ansatte ved norske utenriksstasjoner.'));
assert.equal(titleCandidate.decision, 'title_candidate');
assert.ok('issueId' in titleCandidate && titleCandidate.issueId === '200610');
assert.equal(titleCandidate.autoLink, false);
assert.equal(match(signal(title, 'Dette handler om en annen sak uten kildestøtte.')).decision, 'unmatched');
assert.equal(match(signal('Folketrygdloven', 'Folketrygdloven og norske ansatte.')).decision, 'unmatched');
assert.equal(partialCatalogue(signal(title, title)).decision, 'unmatched');
const ambiguous = createRssCaseMatcher({
  ...catalogue,
  cases: [...realCases, { ...realCases[0], id: '200998', reference: undefined, publicationUrls: [] }],
});
assert.equal(ambiguous(signal(title, title)).decision, 'hold');
const outsideScope = match(signal('Konflikt mellom reindrift og jordbruk i Tufsingdalen', 'Konflikt mellom reindrift og jordbruk i Tufsingdalen i denne saken.'));
assert.equal(outsideScope.decision, 'hold');
assert.equal(match({
  ...signal(title, title), article: { sourceUrl: 'https://example.no/annet', mainText: title, citationUrls: [] },
}).decision, 'hold');
assert.equal(match({ url: 'http://example.no/artikkel', headline: title }).decision, 'hold');
assert.equal(match({ url: 'https://person@www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200610', headline: title }).decision, 'hold');

const invalid = createRssCaseMatcher({ ...catalogue, cases: [...realCases, realCases[0]] });
assert.equal(invalid(signal(title, title)).decision, 'hold');
const incompleteSession = createRssCaseMatcher({ ...catalogue, completeSessions: ['2025-2026'] });
assert.equal(incompleteSession(signal('Prop. 41 L (2026-2027)')).decision, 'hold');

for (const result of [exactCase, prop, reference, titleCandidate, outsideScope, match(signal('Generell nyhet'))]) {
  assert.equal(result.autoLink, false);
  assert.equal(result.reviewOnly, true);
  assert.doesNotMatch(JSON.stringify(result), /user_id|political_storage|autoGenerate.*true/);
}
console.log('rss-case-link-matcher.test.ts: ok');
