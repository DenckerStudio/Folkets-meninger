import assert from 'node:assert/strict';
import { buildEditorialInsightDraftPrefill } from '@/lib/admin/editorial-insight/draft-prefill';
import { formatEditorialInsightDraftTemplate } from '@/lib/admin/editorial-insight/draft-template';

const pageDraft = buildEditorialInsightDraftPrefill({
  kind: 'page',
  periodDays: 7,
  page: {
    id: 'page:%2F',
    path: '/',
    label: 'Forside',
    views: 100,
    sources: ['rybbit'],
  },
});

assert.match(pageDraft.title, /Folk lurer på/);
assert.match(pageDraft.body_md, /Nøkkelspørsmål/);
assert.match(pageDraft.source_event, /^editorial_insight:page:/);

const searchDraft = buildEditorialInsightDraftPrefill({
  kind: 'search',
  periodDays: 30,
  search: { id: 's:1', keyword: 'valgomat', hits: 9, source: 'rybbit' },
});
assert.match(searchDraft.title, /valgomat/i);

const template = formatEditorialInsightDraftTemplate(searchDraft);
assert.match(template, /Kildehendelse:/);

console.log('lib/admin/editorial-insight/draft-prefill.test.ts: ok');