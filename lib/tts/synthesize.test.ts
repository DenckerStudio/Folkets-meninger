import assert from 'node:assert/strict';
import { PIPER_TTS_DEFAULT_LENGTH_SCALE, PIPER_VOICE_NO_NB } from '@/lib/tts/config';

const originalUrl = process.env.PIPER_TTS_URL;
const originalScale = process.env.PIPER_TTS_LENGTH_SCALE;

async function run() {
  process.env.PIPER_TTS_URL = 'http://piper.test';
  delete process.env.PIPER_TTS_LENGTH_SCALE;

  const calls: { url: string; body: unknown }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46]), {
      status: 200,
      headers: { 'content-type': 'audio/wav' },
    });
  }) as typeof fetch;

  try {
    const { synthesizeWithPiper } = await import('@/lib/tts/synthesize');
    const result = await synthesizeWithPiper('Test');

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, 'http://piper.test/synthesize');
    assert.deepEqual(calls[0]?.body, {
      text: 'Test',
      voice: PIPER_VOICE_NO_NB,
      length_scale: PIPER_TTS_DEFAULT_LENGTH_SCALE,
    });

    process.env.PIPER_TTS_LENGTH_SCALE = '1.18';
    calls.length = 0;
    const second = await synthesizeWithPiper('Annet');
    assert.equal(second.ok, true);
    assert.equal((calls[0]?.body as { length_scale: number }).length_scale, 1.18);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) {
      delete process.env.PIPER_TTS_URL;
    } else {
      process.env.PIPER_TTS_URL = originalUrl;
    }
    if (originalScale === undefined) {
      delete process.env.PIPER_TTS_LENGTH_SCALE;
    } else {
      process.env.PIPER_TTS_LENGTH_SCALE = originalScale;
    }
  }

  console.log('lib/tts/synthesize.test.ts: ok');
}

void run();