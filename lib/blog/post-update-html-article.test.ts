import assert from 'node:assert/strict';
import {
  extractArticleDateIsoFromHtml,
  extractVisibleTextFromHtml,
} from '@/lib/blog/post-update-html-article';

const html = `<!doctype html><html><head>
<meta property="article:published_time" content="2026-12-20T09:15:00+01:00"/>
<script>var evil=1</script>
</head><body><main><p>Prop. 133 L (2024–2025) ble behandlet.</p></main></body></html>`;

assert.ok(extractVisibleTextFromHtml(html).includes('Prop. 133 L'));
assert.equal(extractArticleDateIsoFromHtml(html)?.slice(0, 10), '2026-12-20');

console.log('post-update-html-article.test.ts: ok');