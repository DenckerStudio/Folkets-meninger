import assert from 'node:assert/strict';
import {
  extractArticleDateIsoFromHtml,
  extractVisibleTextFromHtml,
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

console.log('post-update-html-article.test.ts: ok');