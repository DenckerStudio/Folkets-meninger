import assert from 'node:assert/strict';
import EventEmitter from 'node:events';
import {
  shouldRunProgressLoopWhilePlaying,
  waitForAudioMetadata,
} from '@/lib/audio/wait-for-audio-metadata';

type FakeAudio = {
  readyState: number;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  emitter: EventEmitter;
};

function makeFakeAudio(readyState: number): FakeAudio {
  const emitter = new EventEmitter();
  return {
    readyState,
    emitter,
    addEventListener(type, listener) {
      emitter.on(type, listener);
    },
    removeEventListener(type, listener) {
      emitter.off(type, listener);
    },
  };
}

assert.equal(shouldRunProgressLoopWhilePlaying({ paused: false }), true);
assert.equal(shouldRunProgressLoopWhilePlaying({ paused: true }), false);

async function run() {
  const immediate = makeFakeAudio(1);
  await waitForAudioMetadata(immediate as unknown as HTMLAudioElement);

  const pending = makeFakeAudio(0);
  const pendingPromise = waitForAudioMetadata(pending as unknown as HTMLAudioElement);
  pending.emitter.emit('loadedmetadata');
  await pendingPromise;

  console.log('lib/audio/wait-for-audio-metadata.test.ts: ok');
}

void run();