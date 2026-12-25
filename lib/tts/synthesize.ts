import {
  CANORA_TTS_SYNTHESIS_TIMEOUT_MS,
  getCanoraTtsUrl,
  getPiperLengthScale,
  getPiperTtsUrl,
  isCanoraTtsConfigured,
  PIPER_TTS_SYNTHESIS_TIMEOUT_MS,
  PIPER_VOICE_NO_NB,
} from '@/lib/tts/config';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';
import { canoraCacheVoiceKey, type CanoraVoice } from '@/lib/tts/voice';

export type TtsSynthesisFailure = { ok: false; error: string; status: 503 | 502 };

export type TtsSynthesisSuccess = {
  ok: true;
  audio: Uint8Array;
  contentType: string;
  /** Verdi for cache-hash og `tts_synthesis_cache.voice`. */
  cacheVoiceKey: string;
};

export type TtsSynthesisResult = TtsSynthesisSuccess | TtsSynthesisFailure;

export type PiperSynthesisResult =
  | { ok: true; audio: Uint8Array; contentType: string }
  | TtsSynthesisFailure;

function isValidWav(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
}

async function fetchSynthesisAudio(
  url: string,
  body: unknown,
  timeoutMs: number,
): Promise<{ ok: true; audio: Uint8Array; contentType: string } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, error: 'Kunne ikke generere opplesning' };
    }

    const buffer = await res.arrayBuffer();
    const audio = new Uint8Array(buffer);
    if (!isValidWav(audio)) {
      return { ok: false, error: 'Ugyldig lydfil fra opplesningstjenesten' };
    }

    const contentType = res.headers.get('content-type')?.includes('audio')
      ? res.headers.get('content-type')!
      : 'audio/wav';

    return { ok: true, audio, contentType };
  } catch {
    return { ok: false, error: 'Opplesningstjenesten svarer ikke' };
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeWithCanora(
  text: string,
  voice: CanoraVoice,
): Promise<PiperSynthesisResult> {
  const baseUrl = getCanoraTtsUrl();
  if (!baseUrl) {
    return { ok: false, error: 'Opplesning er ikke tilgjengelig akkurat nå', status: 503 };
  }

  const result = await fetchSynthesisAudio(
    `${baseUrl}/synthesize`,
    { text, voice, speed: 1.0 },
    CANORA_TTS_SYNTHESIS_TIMEOUT_MS,
  );

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      status: result.error.includes('svarer ikke') ? 503 : 502,
    };
  }

  return { ok: true, audio: result.audio, contentType: result.contentType };
}

export async function synthesizeWithPiper(text: string): Promise<PiperSynthesisResult> {
  const baseUrl = getPiperTtsUrl();
  if (!baseUrl) {
    return { ok: false, error: 'Opplesning er ikke tilgjengelig akkurat nå', status: 503 };
  }

  const spokenText = normalizeNbForTts(text);

  const result = await fetchSynthesisAudio(
    `${baseUrl}/synthesize`,
    {
      text: spokenText,
      voice: PIPER_VOICE_NO_NB,
      length_scale: getPiperLengthScale(),
    },
    PIPER_TTS_SYNTHESIS_TIMEOUT_MS,
  );

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      status: result.error.includes('svarer ikke') ? 503 : 502,
    };
  }

  return { ok: true, audio: result.audio, contentType: result.contentType };
}

/**
 * Canora som primær når `CANORA_TTS_URL` er satt; Piper som fallback ved feil.
 * Uten Canora brukes kun Piper.
 * Forventer tekst som allerede er {@link normalizeNbForTts}-behandlet fra handler (idempotent).
 */
export async function synthesizeTts(speechText: string, canoraVoice: CanoraVoice): Promise<TtsSynthesisResult> {
  if (isCanoraTtsConfigured()) {
    const canora = await synthesizeWithCanora(speechText, canoraVoice);
    if (canora.ok) {
      return {
        ok: true,
        audio: canora.audio,
        contentType: canora.contentType,
        cacheVoiceKey: canoraCacheVoiceKey(canoraVoice),
      };
    }

    if (getPiperTtsUrl()) {
      console.warn('[tts] Canora feilet, faller tilbake til Piper:', canora.error);
      const piper = await synthesizeWithPiper(speechText);
      if (piper.ok) {
        return {
          ok: true,
          audio: piper.audio,
          contentType: piper.contentType,
          cacheVoiceKey: PIPER_VOICE_NO_NB,
        };
      }
      return piper;
    }

    return canora;
  }

  const piper = await synthesizeWithPiper(speechText);
  if (!piper.ok) return piper;
  return {
    ok: true,
    audio: piper.audio,
    contentType: piper.contentType,
    cacheVoiceKey: PIPER_VOICE_NO_NB,
  };
}