import assert from 'node:assert/strict';
import { TTS_MAX_PLAIN_CHARACTERS } from '@/lib/tts/config';
import { buildSpokenScript, markdownToSpokenPlainText, stripHtmlToPlainText } from '@/lib/tts/plain-text';

assert.equal(markdownToSpokenPlainText('## Tittel\n\nHei **verden**.'), 'Tittel Hei verden.');
assert.equal(stripHtmlToPlainText('<p>Hei<br/>verden</p>'), 'Hei verden');
assert.ok(buildSpokenScript(['A', 'B']).includes('A. B'));

const long = 'Setning. '.repeat(600);
const trimmed = buildSpokenScript([long]);
assert.ok(trimmed.length <= TTS_MAX_PLAIN_CHARACTERS + 4);

console.log('lib/tts/plain-text.test.ts: ok');