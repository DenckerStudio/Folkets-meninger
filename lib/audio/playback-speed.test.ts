import assert from 'node:assert/strict';
import EventEmitter from 'node:events';
import { applyPlaybackSpeed } from '@/lib/audio/playback-speed';

const DEFAULT_SPEED = 0.9;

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

async function run() {
  const audio = new SrcResetsPlaybackRateAudio();

  simulateListenPlayerLoadAndPlay(audio, DEFAULT_SPEED);
  assert.equal(audio.playbackRate, DEFAULT_SPEED);
  assert.equal(audio.defaultPlaybackRate, DEFAULT_SPEED);

  await audio.play();
  applyPlaybackSpeed(audio, DEFAULT_SPEED);
  assert.equal(audio.playbackRate, DEFAULT_SPEED);

  audio.playbackRate = 1;
  assert.equal(audio.playbackRate, 1);

  await audio.play();
  applyPlaybackSpeed(audio, DEFAULT_SPEED);
  assert.equal(audio.playbackRate, DEFAULT_SPEED);

  console.log('lib/audio/playback-speed.test.ts: ok');
}

void run();