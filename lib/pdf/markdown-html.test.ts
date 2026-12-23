import assert from 'node:assert/strict';
import { markdownToSafeHtml } from '@/lib/pdf/markdown-html';

const html = markdownToSafeHtml('## Overskrift\n\n**Sterkt** og [lenke](https://example.com)\n\n- punkt');
assert.match(html, /<h2>Overskrift<\/h2>/);
assert.match(html, /<strong>Sterkt<\/strong>/);
assert.match(html, /<a href="https:\/\/example\.com">lenke<\/a>/);
assert.doesNotMatch(html, /<script/i);

const xss = markdownToSafeHtml('<img src=x onerror=alert(1)>');
assert.match(xss, /&lt;img/);

console.log('lib/pdf/markdown-html.test.ts: ok');