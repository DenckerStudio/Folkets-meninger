import assert from 'node:assert/strict';
import {
  assertProductionCmsConfig,
  hasExplicitCmsServerUrl,
  resolveCmsServerUrl,
  resolvePayloadSecret,
  resolveWebPublicUrl,
  trustedPayloadOrigins,
} from './serverOrigins';

assert.equal(resolveCmsServerUrl({}), 'http://localhost:3001');
assert.equal(
  resolveCmsServerUrl({ SERVER_URL: 'https://cms.folkets-meninger.no' }),
  'https://cms.folkets-meninger.no',
);
assert.equal(
  resolveCmsServerUrl({
    PAYLOAD_PUBLIC_SERVER_URL: 'https://cms.example.test',
  }),
  'https://cms.example.test',
);
assert.equal(
  resolveCmsServerUrl({
    SERVER_URL: 'https://cms.primary.test',
    PAYLOAD_PUBLIC_SERVER_URL: 'https://cms.fallback.test',
  }),
  'https://cms.primary.test',
);

assert.equal(resolveWebPublicUrl({}), 'http://localhost:3000');
assert.equal(
  resolveWebPublicUrl({ WEB_PUBLIC_URL: 'https://www.folkets-meninger.no' }),
  'https://www.folkets-meninger.no',
);

assert.deepEqual(
  trustedPayloadOrigins({
    SERVER_URL: 'https://cms.folkets-meninger.no',
    WEB_PUBLIC_URL: 'https://www.folkets-meninger.no',
  }),
  ['https://cms.folkets-meninger.no', 'https://www.folkets-meninger.no'],
);

assert.equal(hasExplicitCmsServerUrl({}), false);
assert.equal(hasExplicitCmsServerUrl({ SERVER_URL: 'https://cms.test' }), true);

assert.throws(
  () =>
    assertProductionCmsConfig({
      NODE_ENV: 'production',
    }),
  /SERVER_URL/,
);

const production = { NODE_ENV: 'production', SERVER_URL: 'https://cms.example.test' };
const fallback = resolvePayloadSecret({ NODE_ENV: 'development' });
assert.equal(resolvePayloadSecret({ NODE_ENV: 'test' }), fallback);
for (const PAYLOAD_SECRET of [undefined, '', '  ', fallback, ' ' + fallback + ' ']) {
  const env = { ...production, PAYLOAD_SECRET };
  assert.throws(() => assertProductionCmsConfig(env), /PAYLOAD_SECRET/);
  assert.throws(() => resolvePayloadSecret(env), /PAYLOAD_SECRET/);
}
const valid = { ...production, PAYLOAD_SECRET: crypto.randomUUID() };
assertProductionCmsConfig(valid);
assert.equal(resolvePayloadSecret(valid), valid.PAYLOAD_SECRET);

console.log('cms/src/lib/serverOrigins.test.ts ok');
