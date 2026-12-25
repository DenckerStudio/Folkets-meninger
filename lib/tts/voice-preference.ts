import {
  DEFAULT_CANORA_VOICE,
  FM_TTS_VOICE_STORAGE_KEY,
  parseCanoraVoice,
  type CanoraVoice,
} from '@/lib/tts/voice';

export { FM_TTS_VOICE_STORAGE_KEY, type CanoraVoice };

export const TTS_VOICE_OPTIONS: ReadonlyArray<{ value: CanoraVoice; label: string }> = [
  { value: 'lars', label: 'Lars' },
  { value: 'ingrid', label: 'Ingrid' },
];

export function readStoredTtsVoice(): CanoraVoice {
  if (typeof window === 'undefined') return DEFAULT_CANORA_VOICE;
  try {
    return parseCanoraVoice(window.localStorage.getItem(FM_TTS_VOICE_STORAGE_KEY));
  } catch {
    return DEFAULT_CANORA_VOICE;
  }
}

export function storeTtsVoice(voice: CanoraVoice): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FM_TTS_VOICE_STORAGE_KEY, voice);
  } catch {
    /* ignore quota / private mode */
  }
}