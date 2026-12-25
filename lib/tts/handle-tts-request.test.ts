import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const handlerSrc = readFileSync('lib/tts/handle-tts-request.ts', 'utf8');
const routeSrc = readFileSync('app/api/tts/route.ts', 'utf8');
const dashboardRouteSrc = readFileSync('app/api/dashboard/tts/route.ts', 'utf8');

assert.match(handlerSrc, /checkRateLimit\(`tts:\$\{ip\}`/);
assert.match(handlerSrc, /trustedClientIp\(request\)/);
assert.match(handlerSrc, /resolvePublishedTtsContent/);
assert.match(handlerSrc, /normalizeNbForTts/);
assert.match(handlerSrc, /synthesizeTts/);
assert.match(handlerSrc, /readCachedTtsAudio/);
assert.doesNotMatch(handlerSrc, /readTtsAudioFromCache/);
assert.match(handlerSrc, /isTtsConfigured/);
assert.match(handlerSrc, /voice: url\.searchParams\.get\('voice'\)/);
assert.match(handlerSrc, /max-age=3600/);
assert.match(handlerSrc, /searchParams\.get\('type'\)/);
assert.doesNotMatch(handlerSrc, /request\.json/);

assert.match(routeSrc, /handleTtsGet/);
assert.match(dashboardRouteSrc, /handleTtsGet/);

console.log('lib/tts/handle-tts-request.test.ts: ok');