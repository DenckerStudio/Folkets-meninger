import assert from 'node:assert/strict';
import { buildSpokenScript, markdownToSpokenPlainText, stripHtmlToPlainText } from '@/lib/tts/plain-text';

assert.equal(markdownToSpokenPlainText('## Tittel\n\nHei **verden**.'), 'Tittel Hei verden.');
assert.equal(stripHtmlToPlainText('<p>Hei<br/>verden</p>'), 'Hei verden');
assert.ok(buildSpokenScript(['A', 'B']).includes('A. B'));

console.log('lib/tts/plain-text.test.ts: ok');