import assert from 'node:assert/strict';
import {
  getCanoraTtsUrl,
  getPiperLengthScale,
  getPiperTtsUrl,
  isCanoraTtsConfigured,
  isPiperTtsConfigured,
  isTtsConfigured,
  PIPER_TTS_DEFAULT_LENGTH_SCALE,
} from '@/lib/tts/config';

const original = process.env.PIPER_TTS_LENGTH_SCALE;
const originalPiperUrl = process.env.PIPER_TTS_URL;
const originalCanoraUrl = process.env.CANORA_TTS_URL;

function restore() {
  if (original === undefined) {
    delete process.env.PIPER_TTS_LENGTH_SCALE;
  } else {
    process.env.PIPER_TTS_LENGTH_SCALE = original;
  }
  if (originalPiperUrl === undefined) {
    delete process.env.PIPER_TTS_URL;
  } else {
    process.env.PIPER_TTS_URL = originalPiperUrl;
  }
  if (originalCanoraUrl === undefined) {
    delete process.env.CANORA_TTS_URL;
  } else {
    process.env.CANORA_TTS_URL = originalCanoraUrl;
  }
}

try {
  delete process.env.PIPER_TTS_LENGTH_SCALE;
  assert.equal(getPiperLengthScale(), PIPER_TTS_DEFAULT_LENGTH_SCALE);

  process.env.PIPER_TTS_LENGTH_SCALE = '1.2';
  assert.equal(getPiperLengthScale(), 1.2);

  process.env.PIPER_TTS_LENGTH_SCALE = '9';
  assert.equal(getPiperLengthScale(), PIPER_TTS_DEFAULT_LENGTH_SCALE);

  process.env.PIPER_TTS_LENGTH_SCALE = 'not-a-number';
  assert.equal(getPiperLengthScale(), PIPER_TTS_DEFAULT_LENGTH_SCALE);

  delete process.env.PIPER_TTS_URL;
  delete process.env.CANORA_TTS_URL;
  assert.equal(isTtsConfigured(), false);

  process.env.PIPER_TTS_URL = 'http://piper.test/';
  assert.equal(getPiperTtsUrl(), 'http://piper.test');
  assert.equal(isPiperTtsConfigured(), true);
  assert.equal(isTtsConfigured(), true);

  process.env.CANORA_TTS_URL = 'http://canora.test///';
  assert.equal(getCanoraTtsUrl(), 'http://canora.test');
  assert.equal(isCanoraTtsConfigured(), true);

  console.log('lib/tts/config.test.ts: ok');
} finally {
  restore();
}