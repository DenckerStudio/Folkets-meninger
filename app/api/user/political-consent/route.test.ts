import assert from 'node:assert/strict';
import { POST } from './route';

async function run() {
  const response = await POST(new Request('https://example.test/api/user/political-consent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' },
    body: JSON.stringify({ action: 'grant_storage', storage: true, expectedUserId: 'synthetic-user' }),
  }));
  assert.equal(response.status, 403);
  console.log('political-consent cross-site grant rejected: ok');
}
void run().catch((err) => { console.error(err); process.exitCode = 1; });
