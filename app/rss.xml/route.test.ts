import assert from 'node:assert/strict';
import { blogRssPath } from '@/lib/blog/urls';
import { GET } from './route';

async function run() {
  const response = GET(new Request('https://localhost:3000/rss.xml'));
  assert.ok(
    response.status === 308 || response.status === 301,
    `expected 308 or 301, got ${response.status}`,
  );

  const location = response.headers.get('Location');
  assert.ok(location, 'missing Location header');
  assert.doesNotMatch(location, /localhost/i);
  assert.equal(location, blogRssPath());

  console.log('app/rss.xml/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});