import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  extractArticleDateIsoFromHtml,
  extractPrimarySubjectText,
  extractVisibleTextFromHtml,
  parseExternalArticleHtml,
} from '@/lib/blog/post-update-html-article';

const html = `<!doctype html><html><head>
<meta property="article:published_time" content="2026-12-20T09:15:00+01:00"/>
<meta property="article:modified_time" content="2026-12-25T09:15:00+01:00"/>
<script>var evil=1</script>
</head><body><main><p>Prop. 10 L (2026&#x2013;2027) ble behandlet.</p>
<a href="https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200132">sak</a>
</main></body></html>`;

assert.ok(extractVisibleTextFromHtml(html).includes('Prop. 10 L'));
assert.equal(extractArticleDateIsoFromHtml(html)?.slice(0, 10), '2026-12-20');

const regjeringen = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-10-l-article-header.html'),
  'utf8',
);
const parsed = parseExternalArticleHtml(regjeringen);
assert.ok(parsed.primaryBodyText.includes('Prop. 10 L'));
assert.ok(parsed.primaryBodyText.includes('skatteloven'));
assert.ok(!parsed.primaryBodyText.includes('Regjeringen.no'));
assert.ok(extractPrimarySubjectText(regjeringen)?.includes('Prop. 10 L'));

const nrk = readFileSync(join(process.cwd(), 'lib/blog/fixtures/nrk-article-header-snippet.html'), 'utf8');
assert.ok(parseExternalArticleHtml(nrk).primaryBodyText.includes('Prop. 10 L'));

console.log('post-update-html-article.test.ts: ok');