/**
 * Helpers for binding HTMLAudioElement state to a 0–1 progress ratio and mm:ss labels.
 */

export type AudioTimingSnapshot = {
  currentTime: number;
  duration: number | null;
};

/** Duration from `audio.duration`, falling back to the seekable range end (Safari / partial load). */
export function readAudioDuration(audio: Pick<HTMLAudioElement, 'duration' | 'seekable'>): number | null {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    return audio.duration;
  }
  try {
    const { seekable } = audio;
    if (seekable.length > 0) {
      const end = seekable.end(seekable.length - 1);
      if (Number.isFinite(end) && end > 0) {
        return end;
      }
    }
  } catch {
    // seekable access can throw in some environments
  }
  return null;
}

export function readAudioTiming(audio: Pick<HTMLAudioElement, 'currentTime' | 'duration' | 'seekable'>): AudioTimingSnapshot {
  const duration = readAudioDuration(audio);
  const currentTime = Number.isFinite(audio.currentTime) && audio.currentTime >= 0 ? audio.currentTime : 0;
  return { currentTime, duration };
}

/** Progress ratio for range inputs; keeps the last ratio if duration is unknown but time is advancing. */
export function computePlaybackProgress(
  timing: AudioTimingSnapshot,
  previousProgress = 0,
): number {
  const { currentTime, duration } = timing;
  if (duration != null && duration > 0) {
    return Math.min(1, Math.max(0, currentTime / duration));
  }
  if (currentTime > 0 && previousProgress > 0) {
    return previousProgress;
  }
  return 0;
}

export function formatPlaybackClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}