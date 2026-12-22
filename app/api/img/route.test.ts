import assert from 'node:assert/strict';
import { GET } from '@/app/api/img/route';

const original = {
  url: process.env.IMGPROXY_INTERNAL_URL,
  key: process.env.IMGPROXY_KEY,
  salt: process.env.IMGPROXY_SALT,
};

function restoreEnv() {
  if (original.url === undefined) delete process.env.IMGPROXY_INTERNAL_URL;
  else process.env.IMGPROXY_INTERNAL_URL = original.url;
  if (original.key === undefined) delete process.env.IMGPROXY_KEY;
  else process.env.IMGPROXY_KEY = original.key;
  if (original.salt === undefined) delete process.env.IMGPROXY_SALT;
  else process.env.IMGPROXY_SALT = original.salt;
}

async function run() {
  delete process.env.IMGPROXY_INTERNAL_URL;
  delete process.env.IMGPROXY_KEY;
  delete process.env.IMGPROXY_SALT;

  const allowed = 'https://data.stortinget.no/photo/test.jpg';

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

  restoreEnv();
  console.log('app/api/img/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});