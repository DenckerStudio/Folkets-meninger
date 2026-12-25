import assert from 'node:assert/strict';
import { ttsContentHash } from '@/lib/tts/cache';
import { PIPER_VOICE_NO_NB } from '@/lib/tts/config';

const text = 'Hei verden.';

const fast = ttsContentHash(text, PIPER_VOICE_NO_NB, 1);
const slow = ttsContentHash(text, PIPER_VOICE_NO_NB, 1.15);

assert.notEqual(fast, slow);
assert.equal(fast, ttsContentHash(text, PIPER_VOICE_NO_NB, 1));
assert.equal(slow, ttsContentHash(text, PIPER_VOICE_NO_NB, 1.15));

const legacyHash = ttsContentHash(text, PIPER_VOICE_NO_NB, 1, 0);
assert.notEqual(legacyHash, fast);

console.log('lib/tts/cache.test.ts: ok');