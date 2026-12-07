import assert from 'node:assert/strict';
import {
  applyUmamiBeforeSend,
  normalizeUmamiPathname,
  sanitizeUmamiPageUrl,
  sanitizeUmamiReferrer,
  shouldDropUmamiPathname,
  shouldTrackUmamiPathname,
} from '@/lib/analytics/umami-before-send';

const ORIGIN = 'https://www.folkets-meninger.no';

const trackedPaths = [
  '/',
  '/blogg',
  '/blogg/slug',
  '/personvern',
  '/dashboard/utforsk',
  '/dashboard/avstemninger',
  '/dashboard/sak/200570',
  '/dashboard/sak/550e8400-e29b-41d4-a716-446655440000',
  '/dashboard/politikere/AB123',
  '/dashboard/folkets-meninger/opinion-1',
  '/dette-snakkes-det-om/6660245f-a518-4771-829c-8bbc31ac2687',
];

for (const path of trackedPaths) {
  assert.equal(shouldTrackUmamiPathname(path), true, `expected track: ${path}`);
}

const droppedPaths = [
  '/dashboard/admin/statistikk',
  '/dashboard/min-side/personvern',
  '/auth/login',
  '/profil/550e8400-e29b-41d4-a716-446655440000',
  '/api/analytics/collect',
  '/stats/script.js',
  '/dashboard/chat',
  '/dashboard/utforsk/reels',
];

for (const path of droppedPaths) {
  assert.equal(shouldDropUmamiPathname(path), true, `expected drop: ${path}`);
  assert.equal(sanitizeUmamiPageUrl(`${ORIGIN}${path}`, ORIGIN), false);
}

assert.equal(normalizeUmamiPathname('/dashboard/sak/200570'), '/dashboard/sak/[id]');
assert.equal(
  normalizeUmamiPathname('/dashboard/sak/550e8400-e29b-41d4-a716-446655440000'),
  '/dashboard/sak/[id]',
);
assert.equal(normalizeUmamiPathname('/dashboard/politikere/AB123'), '/dashboard/politikere/[id]');
assert.equal(
  normalizeUmamiPathname('/dette-snakkes-det-om/6660245f-a518-4771-829c-8bbc31ac2687'),
  '/dette-snakkes-det-om/[id]',
);

const withQuery = sanitizeUmamiPageUrl(
  `${ORIGIN}/dashboard/sak/200570?utm_source=x&status=open&q=secret`,
  ORIGIN,
);
assert.ok(withQuery);
assert.match(withQuery!, /\/dashboard\/sak\/\[id\]/);
assert.ok(withQuery!.includes('status=open'));
assert.equal(withQuery!.includes('utm_source'), false);
assert.equal(withQuery!.includes('q=secret'), false);

assert.equal(
  sanitizeUmamiReferrer(`${ORIGIN}/dashboard/sak/200570?utm_campaign=1`, ORIGIN),
  `${ORIGIN}/dashboard/sak/[id]`,
);

assert.equal(sanitizeUmamiReferrer('https://www.google.com/search?q=folkets', ORIGIN), 'https://www.google.com');

const sakPayload = applyUmamiBeforeSend(
  {
    url: `${ORIGIN}/dashboard/sak/200570`,
    referrer: `${ORIGIN}/dashboard/utforsk`,
  },
  ORIGIN,
);
assert.notEqual(sakPayload, false);
assert.equal((sakPayload as { url: string }).url, `${ORIGIN}/dashboard/sak/[id]`);

const adminPayload = applyUmamiBeforeSend({ url: `${ORIGIN}/dashboard/admin/statistikk` }, ORIGIN);
assert.equal(adminPayload, false);

console.log('lib/analytics/umami-before-send.test.ts ok');