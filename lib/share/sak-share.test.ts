import assert from 'node:assert/strict';
import {
  buildSakBlueskyShareUrl,
  buildSakShareText,
  buildSakXShareUrl,
  sakCanonicalShareUrl,
} from '@/lib/share/sak-share';

const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
process.env.NEXT_PUBLIC_APP_URL = 'https://www.folkets-meninger.no';

try {
  const sakId = '104123';
  const title = 'Ny lov om klima';
  const url = sakCanonicalShareUrl(sakId);
  assert.equal(url, `https://www.folkets-meninger.no/dashboard/sak/${sakId}`);

  const text = buildSakShareText(title);
  assert.match(text, /Ny lov om klima/);
  assert.doesNotMatch(text, /undefined/);

  const xIntent = new URL(buildSakXShareUrl(sakId, title));
  assert.equal(xIntent.origin, 'https://x.com');
  assert.equal(xIntent.pathname, '/intent/tweet');
  assert.equal(xIntent.searchParams.get('url'), url);
  assert.equal(xIntent.searchParams.get('text'), text);

  const bluesky = new URL(buildSakBlueskyShareUrl(sakId, title));
  assert.equal(bluesky.origin, 'https://bsky.app');
  assert.equal(bluesky.searchParams.get('text'), `${text}\n${url}`);
} finally {
  if (originalAppUrl === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  }
}

console.log('lib/share/sak-share.test.ts: ok');