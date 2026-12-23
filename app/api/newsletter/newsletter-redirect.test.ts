import assert from 'node:assert/strict';
import { routes } from '@/lib/routes';
import { DEFAULT_SITE_URL } from '@/lib/seo/metadata';

async function assertPublicRedirect(
  handler: (request: Request) => Promise<Response>,
  requestUrl: string,
  expectedPath: string,
): Promise<void> {
  const response = await handler(new Request(requestUrl));
  assert.ok(
    response.status >= 300 && response.status < 400,
    `expected redirect, got ${response.status}`,
  );
  const location = response.headers.get('Location');
  assert.ok(location, 'missing Location header');
  assert.doesNotMatch(location, /localhost/i);

  const url = new URL(location!);
  assert.equal(url.origin, DEFAULT_SITE_URL);
  assert.equal(url.pathname, expectedPath);
}

async function main(): Promise<void> {
  const prevApp = process.env.NEXT_PUBLIC_APP_URL;
  const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;

  try {
    const { GET: confirmGet } = await import('./confirm/route');
    await assertPublicRedirect(
      confirmGet,
      'http://localhost:3000/api/newsletter/confirm',
      routes.newsletterInvalid,
    );

    const { GET: unsubscribeGet } = await import('./unsubscribe/route');
    await assertPublicRedirect(
      unsubscribeGet,
      'http://localhost:3000/api/newsletter/unsubscribe',
      routes.newsletterInvalid,
    );

    await assertPublicRedirect(
      unsubscribeGet,
      'https://localhost:3000/api/newsletter/unsubscribe?token=',
      routes.newsletterInvalid,
    );
  } finally {
    if (prevApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevApp;
    if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
  }
}

main()
  .then(() => {
    console.log('app/api/newsletter/newsletter-redirect.test.ts: ok');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });