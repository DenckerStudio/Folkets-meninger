export const PIPER_VOICE_NO_NB = 'no_NO-talesyntese-medium';

export const TTS_MAX_PLAIN_CHARACTERS = 8_000;
export const TTS_SYNTHESIS_TIMEOUT_MS = 45_000;

export function getPiperTtsUrl(): string | null {
  const raw = process.env.PIPER_TTS_URL?.trim().replace(/\/+$/, '');
  return raw || null;
}

export function isPiperTtsConfigured(): boolean {
  return getPiperTtsUrl() !== null;
}