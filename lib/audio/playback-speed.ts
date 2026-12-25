/**
 * Holder avspillingshastighet i synk med HTMLMediaElement.
 * Når `src` endres nullstiller nettleseren `playbackRate` til `defaultPlaybackRate`.
 */
export function applyPlaybackSpeed(
  audio: Pick<HTMLAudioElement, 'playbackRate' | 'defaultPlaybackRate'>,
  speed: number,
): void {
  audio.defaultPlaybackRate = speed;
  audio.playbackRate = speed;
}