import assert from 'node:assert/strict';
import { shouldTrackUmamiPathname } from '@/lib/analytics/umami-paths';

const tracked = [
  '/',
  '/blogg',
  '/blogg/slug',
  '/personvern',
  '/vilkar',
  '/innspill',
  '/del/abc',
  '/embed/poll-id',
  '/dashboard/utforsk',
  '/dashboard/avstemninger',
  '/dashboard/politikere',
  '/dashboard/horinger',
  '/dashboard/folkets-meninger',
];

for (const path of tracked) {
  assert.equal(shouldTrackUmamiPathname(path), true, `expected track: ${path}`);
}

const notTracked = [
  '/dashboard/admin',
  '/dashboard/admin/statistikk',
  '/dashboard/min-side',
  '/dashboard/min-side/personvern',
  '/auth/login',
  '/auth/onboarding',
  '/profil/550e8400-e29b-41d4-a716-446655440000',
  '/api/analytics/collect',
  '/stats/script.js',
  '/dashboard',
  '/dashboard/chat',
  '/dashboard/valgomat',
  '/dashboard/innsikt',
  '/dashboard/sak/storting-12345',
  '/dashboard/sak/550e8400-e29b-41d4-a716-446655440000',
  '/dashboard/avstemninger/some-poll',
  '/dashboard/politikere/AB123',
  '/dashboard/folkets-meninger/opinion-1',
  '/dashboard/sporsmal/q-1',
  '/dashboard/utforsk/reels',
];

for (const path of notTracked) {
  assert.equal(shouldTrackUmamiPathname(path), false, `expected no track: ${path}`);
}

console.log('lib/analytics/umami-paths.test.ts ok');