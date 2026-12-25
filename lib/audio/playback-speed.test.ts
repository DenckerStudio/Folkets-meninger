import assert from 'node:assert/strict';
import EventEmitter from 'node:events';
import {
  applyPlaybackSpeed,
  DEFAULT_PLAYBACK_SPEED,
  parseStoredPlaybackSpeed,
  PLAYBACK_SPEED_OPTIONS,
} from '@/lib/audio/playback-speed';

const TEST_SPEED = DEFAULT_PLAYBACK_SPEED;

/**
 * Simulerer at nettleseren setter playbackRate = defaultPlaybackRate når src endres.
 */
class SrcResetsPlaybackRateAudio {
  defaultPlaybackRate = 1;
  playbackRate = 1;
  private _src = '';
  emitter = new EventEmitter();

  get src(): string {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    this.playbackRate = this.defaultPlaybackRate;
  }

  addEventListener(type: string, listener: () => void): void {
    this.emitter.on(type, listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.emitter.off(type, listener);
  }

  emitLoadedMetadata(): void {
    this.emitter.emit('loadedmetadata');
  }

  play(): Promise<void> {
    return Promise.resolve();
  }
}

function simulateListenPlayerLoadAndPlay(audio: SrcResetsPlaybackRateAudio, speed: number): void {
  applyPlaybackSpeed(audio, speed);
  audio.src = 'blob:mock-tts';
  applyPlaybackSpeed(audio, speed);
  audio.emitLoadedMetadata();
  applyPlaybackSpeed(audio, speed);
}

assert.deepEqual([...PLAYBACK_SPEED_OPTIONS], [1, 1.25, 1.5]);
assert.equal(parseStoredPlaybackSpeed(null), 1);
assert.equal(parseStoredPlaybackSpeed('0.9'), 1);
assert.equal(parseStoredPlaybackSpeed('1.25'), 1.25);
assert.equal(parseStoredPlaybackSpeed('2'), 1);
assert.equal(parseStoredPlaybackSpeed('not-a-number'), 1);

async function run() {
  const audio = new SrcResetsPlaybackRateAudio();

  simulateListenPlayerLoadAndPlay(audio, TEST_SPEED);
  assert.equal(audio.playbackRate, TEST_SPEED);
  assert.equal(audio.defaultPlaybackRate, TEST_SPEED);

  await audio.play();
  applyPlaybackSpeed(audio, TEST_SPEED);
  assert.equal(audio.playbackRate, TEST_SPEED);

  audio.playbackRate = 1.25;
  assert.equal(audio.playbackRate, 1.25);

  await audio.play();
  applyPlaybackSpeed(audio, TEST_SPEED);
  assert.equal(audio.playbackRate, TEST_SPEED);

  console.log('lib/audio/playback-speed.test.ts: ok');
}

void run();