import assert from 'node:assert/strict';
import {
  dedupeTopicAroundHitsByIssueIds,
  resolvePublicTopicAroundSakSection,
  suppressAmbiguousTopicExcerpts,
} from './topic-around-public';
import type { TopicAroundSearchItem } from './topic-around-search';

const sampleItem = (issueId: string): TopicAroundSearchItem => ({
  issueId,
  issueTitle: `Sak ${issueId}`,
  excerpt: `Utdrag fra dokument til sak ${issueId}`,
  documentTitle: 'Prop.',
  documentKind: 'lovforslag',
  sourceUrl: 'https://www.stortinget.no/',
  relatedReason: 'Felles tema: test',
  relevanceScore: 0.5,
  publishedAt: null,
});

const fiveItems = ['a', 'b', 'c', 'd', 'e'].map(sampleItem);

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
  result: { ok: true, items: sixItems, themeLabel: 'Tema' },
  issueId: '200',
  excludeIssueIds: ['a'],
});
assert.ok(visible);
assert.equal(visible?.length, 5);

assert.equal(
  resolvePublicTopicAroundSakSection({
    result: { ok: true, items: fiveItems.slice(0, 4), themeLabel: 'Tema' },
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
  issueId: '200608', result: { ok: true, items: [...duplicates, ...fiveItems.slice(0,4)], themeLabel: 'Tema' },
}), null);
assert.deepEqual(resolvePublicTopicAroundSakSection({
  issueId: '200608', result: { ok: true, items: [...duplicates, ...fiveItems], themeLabel: 'Tema' },
}), fiveItems);
assert.deepEqual(dedupeTopicAroundHitsByIssueIds([sampleItem('a'), sampleItem('a'), sampleItem('b')], []),
  [sampleItem('a'), sampleItem('b')]);
// A conflict with an excluded issue remains ambiguous: never infer the other link is correct.
assert.deepEqual(resolvePublicTopicAroundSakSection({
  issueId: '1', result: { ok: true, items: [...duplicates, ...fiveItems], themeLabel: 'Tema' },
}), fiveItems);

console.log('lib/search/topic-around-public.test.ts: ok');