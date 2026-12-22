import assert from 'node:assert/strict';
import { isImgproxyAllowedSourceUrl } from '@/lib/imgproxy/allowed-hosts';

async function run() {
  const allowed = 'https://data.stortinget.no/photo/test.jpg';
  assert.equal(isImgproxyAllowedSourceUrl(allowed), true);
  assert.equal(isImgproxyAllowedSourceUrl('https://evil.example/x.png'), false);

  const { GET } = await import('@/app/api/img/route');

  const savedSupabase = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  const imgproxySaved = {
    url: process.env.IMGPROXY_INTERNAL_URL,
    key: process.env.IMGPROXY_KEY,
    salt: process.env.IMGPROXY_SALT,
  };
  delete process.env.IMGPROXY_INTERNAL_URL;
  delete process.env.IMGPROXY_KEY;
  delete process.env.IMGPROXY_SALT;

  const passthrough = await GET(
    new Request(`http://localhost/api/img?url=${encodeURIComponent(allowed)}&w=400`),
  );

  assert.equal(passthrough.status, 302);
  assert.equal(passthrough.headers.get('location'), allowed);

  const blocked = await GET(
    new Request(
      `http://localhost/api/img?url=${encodeURIComponent('https://evil.example/x.png')}`,
    ),
  );
  assert.equal(blocked.status, 400);

  if (savedSupabase.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = savedSupabase.url;
  if (savedSupabase.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = savedSupabase.key;

  if (imgproxySaved.url === undefined) delete process.env.IMGPROXY_INTERNAL_URL;
  else process.env.IMGPROXY_INTERNAL_URL = imgproxySaved.url;
  if (imgproxySaved.key === undefined) delete process.env.IMGPROXY_KEY;
  else process.env.IMGPROXY_KEY = imgproxySaved.key;
  if (imgproxySaved.salt === undefined) delete process.env.IMGPROXY_SALT;
  else process.env.IMGPROXY_SALT = imgproxySaved.salt;

  console.log('app/api/img/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});