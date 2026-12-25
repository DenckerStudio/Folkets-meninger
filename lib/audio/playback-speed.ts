/**
 * Holder avspillingshastighet i synk med HTMLMediaElement.
 * Når `src` endres nullstiller nettleseren `playbackRate` til `defaultPlaybackRate`.
 */
export const PLAYBACK_SPEED_OPTIONS = [1, 1.25, 1.5] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEED_OPTIONS)[number];
export const DEFAULT_PLAYBACK_SPEED: PlaybackSpeed = 1;

export const FM_TTS_PLAYBACK_SPEED_STORAGE_KEY = 'fm_tts_playback_speed';

function isPlaybackSpeed(value: number): value is PlaybackSpeed {
  return (PLAYBACK_SPEED_OPTIONS as readonly number[]).includes(value);
}

/** Normaliserer lagret eller ugyldig hastighet (f.eks. utdatert 0,9×) til et gyldig valg. */
export function parseStoredPlaybackSpeed(raw: string | null): PlaybackSpeed {
  if (raw == null || raw.trim() === '') return DEFAULT_PLAYBACK_SPEED;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed === 0.9) {
    return DEFAULT_PLAYBACK_SPEED;
  }
  return isPlaybackSpeed(parsed) ? parsed : DEFAULT_PLAYBACK_SPEED;
}

export function readStoredPlaybackSpeed(): PlaybackSpeed {
  if (typeof window === 'undefined') return DEFAULT_PLAYBACK_SPEED;
  try {
    return parseStoredPlaybackSpeed(window.localStorage.getItem(FM_TTS_PLAYBACK_SPEED_STORAGE_KEY));
  } catch {
    return DEFAULT_PLAYBACK_SPEED;
  }
}

export function storePlaybackSpeed(speed: PlaybackSpeed): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FM_TTS_PLAYBACK_SPEED_STORAGE_KEY, String(speed));
  } catch {
    /* ignore quota / private mode */
  }
}

export function applyPlaybackSpeed(
  audio: Pick<HTMLAudioElement, 'playbackRate' | 'defaultPlaybackRate'>,
  speed: number,
): void {
  audio.defaultPlaybackRate = speed;
  audio.playbackRate = speed;
}