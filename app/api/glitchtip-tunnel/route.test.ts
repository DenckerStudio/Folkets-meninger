import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POST } from './route';

async function run(): Promise<void> {
  const middlewareSrc = readFileSync(new URL('../../../middleware.ts', import.meta.url), 'utf8');
  const matcherBlock = middlewareSrc.match(/matcher:\s*\[([\s\S]*?)\],/)?.[1] ?? '';
  assert.doesNotMatch(
    matcherBlock,
    /glitchtip-tunnel/,
    'middleware matcher must not cover /api/glitchtip-tunnel',
  );

  const originalDsn = process.env.GLITCHTIP_DSN;
  delete process.env.GLITCHTIP_DSN;
  try {
    const noopRes = await POST(
      new Request('http://localhost/api/glitchtip-tunnel', { method: 'POST', body: '{}' }),
    );
    assert.equal(noopRes.status, 204);
  } finally {
    if (originalDsn !== undefined) {
      process.env.GLITCHTIP_DSN = originalDsn;
    } else {
      delete process.env.GLITCHTIP_DSN;
    }
  }

  console.log('app/api/glitchtip-tunnel/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});