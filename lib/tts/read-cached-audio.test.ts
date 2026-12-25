import assert from 'node:assert/strict';
import { PIPER_VOICE_NO_NB } from '@/lib/tts/config';
import { ttsContentHash, ttsRequestCacheVoiceKey } from '@/lib/tts/cache';
import { readCachedTtsAudioWithReader } from '@/lib/tts/read-cached-audio';

const speechText = 'Dette er en testtekst for opplesning.';

async function run() {
  const lookups: string[] = [];
  const piperHit = new Uint8Array([1, 2, 3]);
  const ingridHit = new Uint8Array([9, 8, 7]);

  const piperHash = ttsContentHash(speechText, PIPER_VOICE_NO_NB);
  const ingridHash = ttsContentHash(speechText, ttsRequestCacheVoiceKey('ingrid', true));

  const mockReadOnlyPiperCached = async (hash: string): Promise<Uint8Array | null> => {
    lookups.push(hash);
    if (hash === piperHash) return piperHit;
    return null;
  };

  const canoraMissDespitePiper = await readCachedTtsAudioWithReader(
    speechText,
    'ingrid',
    mockReadOnlyPiperCached,
    { canoraConfigured: true, piperConfigured: true },
  );
  assert.equal(canoraMissDespitePiper, null);
  assert.equal(lookups.length, 1);
  assert.equal(lookups[0], ingridHash);

  lookups.length = 0;
  const mockReadIngridHit = async (hash: string): Promise<Uint8Array | null> => {
    lookups.push(hash);
    if (hash === ingridHash) return ingridHit;
    return null;
  };
  const ingridCached = await readCachedTtsAudioWithReader(speechText, 'ingrid', mockReadIngridHit, {
    canoraConfigured: true,
    piperConfigured: true,
  });
  assert.deepEqual(ingridCached, ingridHit);
  assert.equal(lookups.length, 1);

  lookups.length = 0;
  const piperOnly = await readCachedTtsAudioWithReader(
    speechText,
    'ingrid',
    mockReadOnlyPiperCached,
    {
      canoraConfigured: false,
      piperConfigured: true,
    },
  );
  assert.deepEqual(piperOnly, piperHit);
  assert.equal(lookups.length, 1);
  assert.equal(lookups[0], ttsContentHash(speechText, PIPER_VOICE_NO_NB));

  console.log('lib/tts/read-cached-audio.test.ts: ok');
}

void run();