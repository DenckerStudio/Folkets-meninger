export type CanoraVoice = 'lars' | 'ingrid';

export const DEFAULT_CANORA_VOICE: CanoraVoice = 'lars';

/** `localStorage`-nøkkel for valgt Canora-stemme i lydspilleren. */
export const FM_TTS_VOICE_STORAGE_KEY = 'fm_tts_voice';

const CANORA_VOICES: readonly CanoraVoice[] = ['lars', 'ingrid'];

export function parseCanoraVoice(raw: string | null | undefined): CanoraVoice {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === 'ingrid') return 'ingrid';
  return DEFAULT_CANORA_VOICE;
}

export function isCanoraVoice(value: string): value is CanoraVoice {
  return (CANORA_VOICES as readonly string[]).includes(value);
}

export function canoraCacheVoiceKey(voice: CanoraVoice): string {
  return `canora:${voice}`;
}