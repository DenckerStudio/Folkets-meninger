import {
  getPiperLengthScale,
  getPiperTtsUrl,
  PIPER_VOICE_NO_NB,
  TTS_SYNTHESIS_TIMEOUT_MS,
} from '@/lib/tts/config';
import { normalizeNbForTts } from '@/lib/tts/normalize-nb';

export type PiperSynthesisResult =
  | { ok: true; audio: Uint8Array; contentType: string }
  | { ok: false; error: string; status: 503 | 502 };

export async function synthesizeWithPiper(text: string): Promise<PiperSynthesisResult> {
  const baseUrl = getPiperTtsUrl();
  if (!baseUrl) {
    return { ok: false, error: 'Opplesning er ikke tilgjengelig akkurat nå', status: 503 };
  }

  const spokenText = normalizeNbForTts(text);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_SYNTHESIS_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: spokenText,
        voice: PIPER_VOICE_NO_NB,
        length_scale: getPiperLengthScale(),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'Kunne ikke generere opplesning',
        status: 502,
      };
    }

    const buffer = await res.arrayBuffer();
    const contentType = res.headers.get('content-type')?.includes('audio')
      ? res.headers.get('content-type')!
      : 'audio/wav';

    return { ok: true, audio: new Uint8Array(buffer), contentType };
  } catch {
    return {
      ok: false,
      error: 'Opplesningstjenesten svarer ikke',
      status: 503,
    };
  } finally {
    clearTimeout(timer);
  }
}