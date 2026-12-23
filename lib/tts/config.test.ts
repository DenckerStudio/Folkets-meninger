import assert from 'node:assert/strict';
import {
  getPiperLengthScale,
  PIPER_TTS_DEFAULT_LENGTH_SCALE,
} from '@/lib/tts/config';

const original = process.env.PIPER_TTS_LENGTH_SCALE;

function restore() {
  if (original === undefined) {
    delete process.env.PIPER_TTS_LENGTH_SCALE;
  } else {
    process.env.PIPER_TTS_LENGTH_SCALE = original;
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

  console.log('lib/tts/config.test.ts: ok');
} finally {
  restore();
}