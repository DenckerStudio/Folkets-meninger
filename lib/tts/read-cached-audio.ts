import {
  isCanoraTtsConfigured,
  isPiperTtsConfigured,
  PIPER_VOICE_NO_NB,
} from '@/lib/tts/config';
import {
  readTtsAudioFromCache,
  ttsContentHash,
  ttsRequestCacheVoiceKey,
} from '@/lib/tts/cache';
import type { CanoraVoice } from '@/lib/tts/voice';

type ReadCacheFn = (contentHash: string) => Promise<Uint8Array | null>;

/**
 * Slår opp ferdig syntetisert lyd i `tts_synthesis_cache`.
 * Når Canora er konfigurert leses kun `canora:<voice>` — ikke Piper-cache (unngår feil stemme).
 */
export async function readCachedTtsAudioWithReader(
  speechText: string,
  canoraVoice: CanoraVoice,
  readCache: ReadCacheFn,
  options?: { canoraConfigured?: boolean; piperConfigured?: boolean },
): Promise<Uint8Array | null> {
  const canoraOn = options?.canoraConfigured ?? isCanoraTtsConfigured();
  const piperOn = options?.piperConfigured ?? isPiperTtsConfigured();

  if (canoraOn) {
    const canoraKey = ttsRequestCacheVoiceKey(canoraVoice, true);
    const canoraHash = ttsContentHash(speechText, canoraKey);
    return readCache(canoraHash);
  }

  if (piperOn) {
    const piperHash = ttsContentHash(speechText, PIPER_VOICE_NO_NB);
    return readCache(piperHash);
  }

  return null;
}

export async function readCachedTtsAudio(
  speechText: string,
  canoraVoice: CanoraVoice,
): Promise<Uint8Array | null> {
  return readCachedTtsAudioWithReader(speechText, canoraVoice, readTtsAudioFromCache);
}