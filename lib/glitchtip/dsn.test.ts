import assert from 'node:assert/strict';
import {
  parseGlitchtipDsn,
  validateEnvelopeHeaderLine,
} from '@/lib/glitchtip/dsn';

const server = parseGlitchtipDsn('https://testkey@errors.example.test/1');
assert.ok(server);

assert.equal(parseGlitchtipDsn(''), null);
assert.equal(parseGlitchtipDsn('ftp://x/1'), null);
assert.equal(parseGlitchtipDsn('https://errors.example.test/1'), null);
assert.equal(parseGlitchtipDsn('https://testkey@errors.example.test/not-a-project'), null);

const crossHost = validateEnvelopeHeaderLine(
  JSON.stringify({ dsn: 'https://testkey@other-host.example.test/1' }),
  server,
);
assert.deepEqual(crossHost, { ok: true, envelopeDsn: parseGlitchtipDsn('https://testkey@other-host.example.test/1') });

const mismatch = validateEnvelopeHeaderLine(
  JSON.stringify({ dsn: 'https://wrong@other-host.example.test/1' }),
  server,
);
assert.deepEqual(mismatch, { ok: false, status: 403 });

console.log('lib/glitchtip/dsn.test.ts: ok');