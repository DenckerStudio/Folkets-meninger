import assert from 'node:assert/strict';
import type { ErrorEvent } from '@sentry/core';
import {
  glitchtipBeforeSend,
  isGlitchtipClientAbortNoise,
} from '@/lib/glitchtip/client-abort-noise';

const passthrough = { event_id: 'evt', message: 'real' } as ErrorEvent;

assert.equal(isGlitchtipClientAbortNoise(new Error('failed to pipe response')), true);
assert.equal(isGlitchtipClientAbortNoise(new Error('aborted')), true);
assert.equal(isGlitchtipClientAbortNoise(Object.assign(new Error(''), { name: 'AbortError' })), true);
assert.equal(isGlitchtipClientAbortNoise(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' })), true);

assert.equal(isGlitchtipClientAbortNoise(new TypeError('Cannot read properties of undefined')), false);
assert.equal(isGlitchtipClientAbortNoise(new Error('aborted by user action')), false);
assert.equal(isGlitchtipClientAbortNoise(new Error('database connection failed')), false);

assert.equal(
  glitchtipBeforeSend(passthrough, { originalException: new Error('failed to pipe response') }),
  null,
);
assert.equal(glitchtipBeforeSend(passthrough, { originalException: new Error('aborted') }), null);
assert.equal(
  glitchtipBeforeSend(passthrough, {
    originalException: new TypeError('Cannot read properties of undefined'),
  }),
  passthrough,
);
assert.equal(
  glitchtipBeforeSend(passthrough, {
    originalException: new Error('Postgres connection refused'),
  }),
  passthrough,
);

console.log('lib/glitchtip/client-abort-noise.test.ts ok');