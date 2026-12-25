import assert from 'node:assert/strict';
import { parseEditorialInsightDraftRequest } from '@/lib/admin/editorial-insight/draft-api';

assert.equal(parseEditorialInsightDraftRequest(null), null);
assert.equal(parseEditorialInsightDraftRequest({ kind: 'nope' }), null);

const page = parseEditorialInsightDraftRequest({
  kind: 'page',
  periodDays: 7,
  page: {
    id: 'page:x',
    path: '/blogg/foo',
    label: 'Foo',
    views: 1,
    sources: ['umami'],
  },
});
assert.ok(page);
assert.equal(page?.kind, 'page');
assert.equal(page?.periodDays, 7);

const feedback = parseEditorialInsightDraftRequest({
  kind: 'feedback',
  periodDays: 30,
  feedback: {
    id: 'r1',
    surveyId: 's1',
    surveyName: 'Test',
    createdAt: '2026-01-01T00:00:00.000Z',
    excerpt: 'Hva skjer med moms?',
    actionLabel: null,
    pageUrl: null,
  },
});
assert.ok(feedback);

console.log('lib/admin/editorial-insight/draft-api.test.ts: ok');