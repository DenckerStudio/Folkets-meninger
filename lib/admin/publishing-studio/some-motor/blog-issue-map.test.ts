import assert from 'node:assert/strict';
import {
  parseBlogSlugFromCmsExport,
  parseIssueIdFromCmsExport,
} from '@/lib/admin/publishing-studio/some-motor/blog-issue-map';

const sample = `# Stortinget vedtar endringer
status=published publishedAt=2026-12-27T00:25:10.269Z slug=stortinget-vedtar-endringer-i-straffeprosessloven-om-selvstendig-inndragning-200492

[Se saken](https://www.folkets-meninger.no/dashboard/sak/200492)
`;

assert.equal(
  parseBlogSlugFromCmsExport(sample),
  'stortinget-vedtar-endringer-i-straffeprosessloven-om-selvstendig-inndragning-200492',
);
assert.equal(parseIssueIdFromCmsExport(sample, 'ignored'), '200492');

console.log('lib/admin/publishing-studio/some-motor/blog-issue-map.test.ts: ok');