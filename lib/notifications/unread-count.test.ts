import assert from 'node:assert/strict';
import { unreadCountResponse } from './unread-count';

async function run() {
  let queries = 0;
  const guest = await unreadCountResponse({
    currentUserId: async () => null,
    countUnread: async () => { queries++; return { count: 10, error: null }; },
  });
  assert.equal(guest.status, 200);
  assert.deepEqual(await guest.json(), { count: 0 });
  assert.equal(queries, 0);
  assert.equal(guest.headers.get('cache-control'), 'private, no-store');

  for (const count of [0, 12]) {
    const response = await unreadCountResponse({
      currentUserId: async () => 'synthetic-user',
      countUnread: async (id) => {
        assert.equal(id, 'synthetic-user');
        return { count, error: null };
      },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { count });
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }

  const invalidResults = [
    { count: null, error: null },
    { count: null, error: new Error('synthetic db failure') },
    { count: 0, error: { message: 'synthetic DB error despite count' } },
    { count: -1, error: null },
    { count: 1.5, error: null },
    { count: Number.NaN, error: null },
  ];
  for (const result of invalidResults) {
    const response = await unreadCountResponse({ currentUserId: async () => 'synthetic', countUnread: async () => result });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Kunne ikke hente antall uleste varsler' });
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }

  const failedQuery = await unreadCountResponse({ currentUserId: async () => 'synthetic', countUnread: async () => { throw new Error('synthetic offline'); } });
  const failedAuth = await unreadCountResponse({ currentUserId: async () => { throw new Error('synthetic auth unavailable'); }, countUnread: async () => { throw new Error('should not query'); } });
  for (const response of [failedQuery, failedAuth]) {
    assert.equal(response.status, 503);
    assert.ok(!('count' in await response.json()));
  }
  console.log('notification unread count distinguishes verified zero from service errors');
}
void run();
