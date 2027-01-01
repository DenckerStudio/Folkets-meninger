import assert from 'node:assert/strict';
import {
  dedupeTopicAroundHitsByIssueIds,
  resolvePublicTopicAroundSakSection,
  suppressAmbiguousTopicExcerpts,
} from './topic-around-public';
import type { TopicAroundSearchItem } from './topic-around-search';

const sampleItem = (issueId: string): TopicAroundSearchItem => ({
  issueId,
  issueTitle: `Fagbevegelsen og arbeidsrettighetene – sak ${issueId}`,
  excerpt: `Utdrag om fagbevegelse og arbeidsrettigheter til sak ${issueId}`,
  documentTitle: 'Prop.',
  documentKind: 'lovforslag',
  sourceUrl: 'https://www.stortinget.no/',
  relatedReason: 'Felles tema: test',
  relevanceScore: 0.5,
  publishedAt: null,
});

const fiveItems = ['a', 'b', 'c', 'd', 'e'].map(sampleItem);
const supportedItems = fiveItems.map(item => ({...item, relatedReason: 'Felles nøkkelord: fagbevegelsen, arbeidsrettighetene'}));

assert.equal(
  resolvePublicTopicAroundSakSection({
    result: { ok: false, reason: 'rpc_failed' },
    issueId: '100',
  }),
  null,
);

assert.equal(
  resolvePublicTopicAroundSakSection({
    result: { ok: false, reason: 'embedding_unavailable' },
    issueId: '100',
  }),
  null,
);

assert.equal(
  resolvePublicTopicAroundSakSection({
    result: { ok: false, reason: 'disabled' },
    issueId: '100',
  }),
  null,
);

const sixItems = [...fiveItems, sampleItem('f')];
const visible = resolvePublicTopicAroundSakSection({
  result: { ok: true, items: sixItems, themeLabel: 'Styrke fagbevegelsen og arbeidsrettighetene' },
  issueId: '200',
  excludeIssueIds: ['a'],
});
assert.ok(visible);
assert.equal(visible?.length, 5);

assert.equal(
  resolvePublicTopicAroundSakSection({
    result: { ok: true, items: fiveItems.slice(0, 4), themeLabel: 'Styrke fagbevegelsen og arbeidsrettighetene' },
    issueId: '200',
  }),
  null,
);

assert.deepEqual(dedupeTopicAroundHitsByIssueIds(fiveItems, ['b', 'x']), [
  sampleItem('a'),
  sampleItem('c'),
  sampleItem('d'),
  sampleItem('e'),
]);

// Actual failure pattern: a plenary excerpt with differently indexed links
// appeared under many unrelated issue titles. Keep none of those attributions.
const common = 'Å innføre en aldersgrense på sosiale medier er omdiskutert.';
const duplicates = [
  { ...sampleItem('1'), excerpt: `…${common}…`, sourceUrl: 'https://www.stortinget.no/ref/1' },
  { ...sampleItem('2'), excerpt: common, sourceUrl: 'https://www.stortinget.no/ref/2' },
  { ...sampleItem('3'), excerpt: common.toUpperCase().replaceAll(' ', '  \n') },
  { ...sampleItem('4'), excerpt: null },
];
assert.deepEqual(suppressAmbiguousTopicExcerpts([...duplicates, ...fiveItems]), fiveItems);
assert.equal(resolvePublicTopicAroundSakSection({
  issueId: '200608', result: { ok: true, items: [...duplicates, ...fiveItems.slice(0,4)], themeLabel: 'Styrke fagbevegelsen og arbeidsrettighetene' },
}), null);
assert.deepEqual(resolvePublicTopicAroundSakSection({
  issueId: '200608', result: { ok: true, items: [...duplicates, ...fiveItems], themeLabel: 'Styrke fagbevegelsen og arbeidsrettighetene' },
}), supportedItems);
assert.deepEqual(dedupeTopicAroundHitsByIssueIds([sampleItem('a'), sampleItem('a'), sampleItem('b')], []),
  [sampleItem('a'), sampleItem('b')]);
// A conflict with an excluded issue remains ambiguous: never infer the other link is correct.
assert.deepEqual(resolvePublicTopicAroundSakSection({
  issueId: '1', result: { ok: true, items: [...duplicates, ...fiveItems], themeLabel: 'Styrke fagbevegelsen og arbeidsrettighetene' },
}), supportedItems);

// Actual unrelated public hit titles from case 200614; generic matching formulae cannot establish relation.
const unrelated: TopicAroundSearchItem[] = [
  {...sampleItem('200479'), issueTitle:'Representantforslag om å omklassifisere Statkraft fra kategori 1 til kategori 2 i statens eierskapsforvaltning', excerpt:'Representantforslag fra stortingsrepresentantene om å omklassifisere Statkraft fra kategori 1 til kategori 2'},
  {...sampleItem('200051'), issueTitle:'Representantforslag om endrede kriterier for valg av medlemmer til Den norske Nobelkomité', excerpt:'Presidenten: Etter ønske fra kontroll- og konstitusjonskomiteen vil presidenten ordne debatten'},
  {...sampleItem('200468'), issueTitle:'Representantforslag om å avskaffe urimelige representantytelser', excerpt:'Representantforslag fra stortingsrepresentantene om å avskaffe urimelige representantytelser'},
];
assert.equal(resolvePublicTopicAroundSakSection({issueId:'200614',result:{ok:true,items:[...unrelated,...fiveItems.slice(0,2)],themeLabel:'Styrke fagbevegelsen og arbeidsrettighetene'}}), null);
assert.deepEqual(resolvePublicTopicAroundSakSection({issueId:'200614',result:{ok:true,items:[...unrelated,...fiveItems],themeLabel:'Styrke fagbevegelsen og arbeidsrettighetene'}}), supportedItems);
console.log('lib/search/topic-around-public.test.ts: ok');