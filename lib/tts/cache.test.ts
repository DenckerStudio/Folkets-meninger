import assert from 'node:assert/strict';
import { ttsContentHash } from '@/lib/tts/cache';
import { PIPER_VOICE_NO_NB } from '@/lib/tts/config';
import { canoraCacheVoiceKey } from '@/lib/tts/voice';

const text = 'Hei verden.';

const fast = ttsContentHash(text, PIPER_VOICE_NO_NB, 1);
const slow = ttsContentHash(text, PIPER_VOICE_NO_NB, 1.15);

assert.notEqual(fast, slow);
assert.equal(fast, ttsContentHash(text, PIPER_VOICE_NO_NB, 1));
assert.equal(slow, ttsContentHash(text, PIPER_VOICE_NO_NB, 1.15));

const legacyHash = ttsContentHash(text, PIPER_VOICE_NO_NB, 1, 0);
assert.notEqual(legacyHash, fast);

const lars = ttsContentHash(text, canoraCacheVoiceKey('lars'));
const ingrid = ttsContentHash(text, canoraCacheVoiceKey('ingrid'));
const piper = ttsContentHash(text, PIPER_VOICE_NO_NB, 1.22);

assert.notEqual(lars, ingrid);
assert.notEqual(lars, piper);
assert.notEqual(ingrid, piper);

console.log('lib/tts/cache.test.ts: ok');