import assert from 'node:assert/strict';
import { isAutoplayNotAllowedError } from '@/lib/audio/media-playback-error';

assert.equal(isAutoplayNotAllowedError(new DOMException('play', 'NotAllowedError')), true);
assert.equal(isAutoplayNotAllowedError(Object.assign(new Error('play'), { name: 'NotAllowedError' })), true);
assert.equal(isAutoplayNotAllowedError(new Error('network')), false);
assert.equal(isAutoplayNotAllowedError(null), false);

console.log('lib/audio/media-playback-error.test.ts: ok');