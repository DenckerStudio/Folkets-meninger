import assert from 'node:assert/strict';
import {
  canoraCacheVoiceKey,
  DEFAULT_CANORA_VOICE,
  parseCanoraVoice,
} from '@/lib/tts/voice';

assert.equal(parseCanoraVoice(null), DEFAULT_CANORA_VOICE);
assert.equal(parseCanoraVoice(''), DEFAULT_CANORA_VOICE);
assert.equal(parseCanoraVoice('LARS'), 'lars');
assert.equal(parseCanoraVoice('ingrid'), 'ingrid');
assert.equal(parseCanoraVoice('unknown'), DEFAULT_CANORA_VOICE);

assert.equal(canoraCacheVoiceKey('lars'), 'canora:lars');
assert.equal(canoraCacheVoiceKey('ingrid'), 'canora:ingrid');

console.log('lib/tts/voice.test.ts: ok');