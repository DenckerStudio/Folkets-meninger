import { routes } from '@/lib/routes';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert';

const nextConfigPath = join(process.cwd(), 'next.config.ts');
const nextConfigContent = readFileSync(nextConfigPath, 'utf-8');

function testUtforskReelsRoute() {
  const baseUrl = routes.utforskReels();
  assert.strictEqual(baseUrl, '/dashboard/utforsk/reels', 'utforskReels() should return /dashboard/utforsk/reels');

  const withPollId = routes.utforskReels('a b');
  assert.strictEqual(
    withPollId,
    '/dashboard/utforsk/reels?poll=a%20b',
    'utforskReels("a b") should return URL-encoded poll parameter',
  );

  console.log('✓ routes.utforskReels() tests passed');
}

function testNextConfigRedirects() {
  const redirects = [
    { source: '/avstemninger/reels', destination: '/dashboard/avstemninger' },
    { source: '/dashboard/avstemninger/reels', destination: '/dashboard/avstemninger' },
    { source: '/reels', destination: '/dashboard/avstemninger' },
    { source: '/dashboard/reels', destination: '/dashboard/avstemninger' },
    { source: '/dashboard/utforsk/reels', destination: '/dashboard/avstemninger' },
  ];

  for (const redirect of redirects) {
    const pattern = new RegExp(
      `source:\\s*['"]${redirect.source.replace('/', '\\/')}['"]\\s*,\\s*destination:\\s*['"]${redirect.destination.replace('/', '\\/')}['"]`,
    );
    assert.ok(
      pattern.test(nextConfigContent),
      `next.config.ts should contain redirect from ${redirect.source} to ${redirect.destination}`,
    );
  }

  assert.doesNotMatch(
    nextConfigContent,
    /destination:\s*['"][^'"]*utforsk\/reels[^'"]*['"]/,
    'no redirect destination may point at the retired Reels feed',
  );

  console.log('✓ next.config.ts redirect tests passed');
}

testUtforskReelsRoute();
testNextConfigRedirects();

console.log('All reels-route tests passed!');
