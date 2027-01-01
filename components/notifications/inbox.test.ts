import assert from 'node:assert/strict';
import { filterInbox, groupInbox, mapApiNotification, safeNotificationHref, type ApiNotification } from './map-notification';
import { makeInboxTransport, InboxRequestError } from './inbox-transport';
import { readInboxArchive, writeInboxArchive } from './inbox-archive';

const sample: ApiNotification = { id: 'a', title: 'Ny sak', body: 'Detaljer', url: '/dashboard/sak/1', created_at: '2027-01-01T10:00:00Z', read_at: null, channel: 'categories', type: 'new_case' };
const a = mapApiNotification(sample, new Set());
const b = mapApiNotification({ ...sample, id: 'b', read_at: sample.created_at, channel: 'labels', title: 'Emne' }, new Set(['b']));
const c = mapApiNotification({ ...sample, id: 'c', read_at: sample.created_at, channel: 'general' }, new Set());
assert.deepEqual(filterInbox([a, b, c], 'all', 'all').map((item) => item.id), ['a', 'c']);
assert.deepEqual(filterInbox([a, b, c], 'unread', 'all').map((item) => item.id), ['a']);
assert.deepEqual(filterInbox([a, b, c], 'archived', 'labels').map((item) => item.id), ['b']);
assert.deepEqual(filterInbox([a, b, c], 'all', 'other').map((item) => item.id), ['c']);
assert.equal(groupInbox([a, c], new Date('2027-01-01T11:00:00Z'))[0]?.label, 'I dag');
assert.equal(groupInbox([{ ...a, createdAt: 'bad' }])[0]?.label, 'Ukjent dato');
assert.equal(a.kind, 'case');
assert.equal(safeNotificationHref('https://www.folkets-meninger.no/dashboard/sak/1?fane=dokumenter'), '/dashboard/sak/1?fane=dokumenter');
for (const url of ['javascript:alert(1)', '//evil.test', 'https://evil.test', 'https://folkets-meninger.no//evil.test', '/foo/..//evil.test', '/\\evil.test', 'data:text/html,x']) {
  assert.equal(safeNotificationHref(url), null, url);
}
assert.equal(mapApiNotification({ ...sample, body: null }, new Set()).body, null);

const data = new Map<string, string>([['fs-varsler-archived', JSON.stringify(['a', 'foreign'])]]);
const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
assert.deepEqual([...readInboxArchive(storage, 'user1', ['a', 'b'])], ['a']);
writeInboxArchive(storage, 'user1', 'a', false);
assert.deepEqual([...readInboxArchive(storage, 'user1', ['a', 'b'])], []);
writeInboxArchive(storage, 'user1', 'b', true);
assert.deepEqual([...readInboxArchive(storage, 'user1', ['a', 'b'])], ['b']);
assert.deepEqual([...readInboxArchive(storage, 'user2', ['a', 'b'])], ['a'], 'scoped changes never affect another user');
assert.deepEqual([...readInboxArchive(storage, 'user1', ['c'])], [], 'no foreign archive rows');

async function run() {
  const calls: Array<[RequestInfo | URL, RequestInit | undefined]> = [];
  const transport = makeInboxTransport(async (input, init) => {
    calls.push([input, init]);
    if (init?.method === 'POST') return Response.json({ ok: true });
    return String(input).includes('unread-count') ? Response.json({ count: 5 }) : Response.json({ notifications: [sample] });
  });
  assert.equal((await transport.list(100))[0].id, 'a');
  assert.equal(await transport.unreadCount(), 5, 'server count independent of loaded rows');
  await transport.markRead({ action: 'mark_read', ids: ['a'] });
  await transport.markRead({ action: 'mark_all_read' });
  assert.deepEqual(JSON.parse(String(calls[2][1]?.body)), { action: 'mark_read', ids: ['a'] });
  assert.deepEqual(JSON.parse(String(calls[3][1]?.body)), { action: 'mark_all_read' });
  assert.ok(calls.every(([,init]) => init?.cache === 'no-store'));

  const fail = makeInboxTransport(async () => Response.json({ error: 'no' }, { status: 401 }));
  await assert.rejects(() => fail.list(100), (error: unknown) => error instanceof InboxRequestError && error.status === 401);
  await assert.rejects(() => fail.markRead({ action: 'mark_all_read' }));
  const malformed = makeInboxTransport(async () => Response.json({ notifications: [{ id: 'a' }], count: '5', ok: false }));
  await assert.rejects(() => malformed.list(100));
  await assert.rejects(() => malformed.unreadCount());
  await assert.rejects(() => malformed.markRead({ action: 'mark_all_read' }));
  console.log('notification inbox mapping, local archive, filters and transport: ok');
}
void run();
