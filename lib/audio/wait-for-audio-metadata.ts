/** `HTMLMediaElement.HAVE_METADATA` — inlined so Node unit tests can import this module. */
const HAVE_METADATA = 1;

/**
 * Wait until an HTMLAudioElement has readable duration (loadedmetadata or already ready).
 */
export function waitForAudioMetadata(
  audio: Pick<HTMLAudioElement, 'readyState' | 'addEventListener' | 'removeEventListener'>,
): Promise<void> {
  if (audio.readyState >= HAVE_METADATA) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('audio metadata load failed'));
    };
    const cleanup = () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
    };
    audio.addEventListener('loadedmetadata', onLoaded, { once: true });
    audio.addEventListener('error', onError, { once: true });
  });
}

/** Start rAF progress updates when listeners attach after playback already began. */
export function shouldRunProgressLoopWhilePlaying(audio: Pick<HTMLAudioElement, 'paused'>): boolean {
  return !audio.paused;
}