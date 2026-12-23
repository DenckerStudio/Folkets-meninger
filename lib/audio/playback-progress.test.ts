import assert from 'node:assert/strict';
import {
  computePlaybackProgress,
  formatPlaybackClock,
  readAudioDuration,
  readAudioTiming,
} from '@/lib/audio/playback-progress';

assert.equal(formatPlaybackClock(0), '0:00');
assert.equal(formatPlaybackClock(65), '1:05');
assert.equal(formatPlaybackClock(Number.NaN), '0:00');

assert.equal(readAudioDuration({ duration: 120, seekable: { length: 0, end: () => 0 } as unknown as TimeRanges }), 120);

const seekable = {
  length: 1,
  end: (index: number) => (index === 0 ? 48 : 0),
} as TimeRanges;

assert.equal(
  readAudioDuration({ duration: Number.NaN, seekable }),
  48,
);

const timing = readAudioTiming({ currentTime: 12, duration: 60, seekable });
assert.equal(timing.duration, 60);
assert.equal(computePlaybackProgress(timing, 0), 0.2);

assert.equal(
  computePlaybackProgress({ currentTime: 5, duration: null }, 0.25),
  0.25,
);

assert.equal(computePlaybackProgress({ currentTime: 10, duration: 10 }, 0), 1);

console.log('lib/audio/playback-progress.test.ts: ok');