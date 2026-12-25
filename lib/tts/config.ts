export const PIPER_VOICE_NO_NB = 'no_NO-talesyntese-medium';

/** Default Piper `length_scale` (>1 = slower). Tuned for norsk opplesning. */
export const PIPER_TTS_DEFAULT_LENGTH_SCALE = 1.22;

/** Tittel + oppsummering/nøkkelpunkter — holder Piper-kall fornuftig korte. */
export const TTS_MAX_PLAIN_CHARACTERS = 3_200;
export const PIPER_TTS_SYNTHESIS_TIMEOUT_MS = 25_000;
/** Canora på CPU kan bruke lengre tid på store tekster (chunked). */
export const CANORA_TTS_SYNTHESIS_TIMEOUT_MS = 35_000;

/** @deprecated Bruk PIPER_TTS_SYNTHESIS_TIMEOUT_MS */
export const TTS_SYNTHESIS_TIMEOUT_MS = PIPER_TTS_SYNTHESIS_TIMEOUT_MS;

const LENGTH_SCALE_MIN = 0.5;
const LENGTH_SCALE_MAX = 2.5;

export function getPiperLengthScale(): number {
  const raw = process.env.PIPER_TTS_LENGTH_SCALE?.trim();
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= LENGTH_SCALE_MIN && parsed <= LENGTH_SCALE_MAX) {
      return parsed;
    }
  }
  return PIPER_TTS_DEFAULT_LENGTH_SCALE;
}

export function getPiperTtsUrl(): string | null {
  const raw = process.env.PIPER_TTS_URL?.trim().replace(/\/+$/, '');
  return raw || null;
}

export function getCanoraTtsUrl(): string | null {
  const raw = process.env.CANORA_TTS_URL?.trim().replace(/\/+$/, '');
  return raw || null;
}

export function isPiperTtsConfigured(): boolean {
  return getPiperTtsUrl() !== null;
}

export function isCanoraTtsConfigured(): boolean {
  return getCanoraTtsUrl() !== null;
}

/** Minst én syntesemotor er tilgjengelig (Canora og/eller Piper). */
export function isTtsConfigured(): boolean {
  return isCanoraTtsConfigured() || isPiperTtsConfigured();
}