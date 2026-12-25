import assert from 'node:assert/strict';
import {
  PIPER_TTS_DEFAULT_LENGTH_SCALE,
  PIPER_VOICE_NO_NB,
} from '@/lib/tts/config';

const originalPiperUrl = process.env.PIPER_TTS_URL;
const originalCanoraUrl = process.env.CANORA_TTS_URL;
const originalScale = process.env.PIPER_TTS_LENGTH_SCALE;

const MINIMAL_WAV = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
]);

async function run() {
  process.env.PIPER_TTS_URL = 'http://piper.test';
  delete process.env.CANORA_TTS_URL;
  delete process.env.PIPER_TTS_LENGTH_SCALE;

  const calls: { url: string; body: unknown }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return new Response(MINIMAL_WAV, {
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

    process.env.CANORA_TTS_URL = 'http://canora.test';
    calls.length = 0;
    const warnings: unknown[] = [];
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };

    globalThis.fetch = (async (input, init) => {
      const url = String(input);
      calls.push({
        url,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (url.includes('canora.test')) {
        return new Response('not wav', { status: 502 });
      }
      return new Response(MINIMAL_WAV, {
        status: 200,
        headers: { 'content-type': 'audio/wav' },
      });
    }) as typeof fetch;

    const { synthesizeTts } = await import('@/lib/tts/synthesize');
    const fallback = await synthesizeTts('Hei', 'ingrid');
    assert.equal(fallback.ok, true);
    if (fallback.ok) {
      assert.equal(fallback.cacheVoiceKey, PIPER_VOICE_NO_NB);
    }
    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.url, 'http://canora.test/synthesize');
    assert.deepEqual(calls[0]?.body, { text: 'Hei', voice: 'ingrid', speed: 1.0 });
    assert.equal(calls[1]?.url, 'http://piper.test/synthesize');
    assert.ok(warnings.length >= 1);

    console.warn = originalWarn;

    calls.length = 0;
    globalThis.fetch = (async (input, init) => {
      calls.push({
        url: String(input),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(MINIMAL_WAV, {
        status: 200,
        headers: { 'content-type': 'audio/wav' },
      });
    }) as typeof fetch;

    const canoraOk = await synthesizeTts('Hei', 'lars');
    assert.equal(canoraOk.ok, true);
    if (canoraOk.ok) {
      assert.equal(canoraOk.cacheVoiceKey, 'canora:lars');
    }
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, 'http://canora.test/synthesize');
  } finally {
    globalThis.fetch = originalFetch;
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
    if (originalScale === undefined) {
      delete process.env.PIPER_TTS_LENGTH_SCALE;
    } else {
      process.env.PIPER_TTS_LENGTH_SCALE = originalScale;
    }
  }

  console.log('lib/tts/synthesize.test.ts: ok');
}

void run();