import assert from 'node:assert/strict';
import { parseCalendarWindow } from '@/lib/admin/redaksjonell-kalender/aggregate';
import {
  isListmonkCalendarConfigured,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { filterEditorialCalendarItems } from '@/lib/admin/redaksjonell-kalender/filter';
import { groupEditorialItemsByOsloDay } from '@/lib/admin/redaksjonell-kalender/group-by-day';
import {
  channelMetaFromFetch,
  mapBlogPostToCalendarItems,
  mapListmonkCampaignToCalendarItem,
  mapPostizPostToCalendarItem,
} from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

const envSnapshot = {
  LISTMONK_API_URL: process.env.LISTMONK_API_URL,
  LISTMONK_ADMIN_URL: process.env.LISTMONK_ADMIN_URL,
  LISTMONK_API_KEY: process.env.LISTMONK_API_KEY,
  LISTMONK_API_USER: process.env.LISTMONK_API_USER,
  CMS_URL: process.env.CMS_URL,
  POSTIZ_ADMIN_URL: process.env.POSTIZ_ADMIN_URL,
};

function restoreEnv() {
  for (const [key, value] of Object.entries(envSnapshot)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

const now = new Date('2026-06-15T12:00:00.000Z');

{
  process.env.CMS_URL = 'https://cms.example.test';
  const items = mapBlogPostToCalendarItems(
    {
      id: '42',
      slug: 'test',
      title: 'Planlagt artikkel',
      excerpt: '',
      bodyMarkdown: '',
      _status: 'published',
      publishedAt: '2026-07-01T09:00:00.000Z',
    },
    now,
  );
  assert.equal(items.length, 1);
  assert.equal(items[0]!.status, 'planlagt');
  restoreEnv();
}

{
  process.env.LISTMONK_ADMIN_URL = 'https://mail.example.test';
  const item = mapListmonkCampaignToCalendarItem(
    {
      id: 7,
      subject: 'Nyhetsbrev juni',
      status: 'scheduled',
      send_at: '2026-06-20T08:00:00.000Z',
    },
    now,
  );
  assert.ok(item);
  assert.equal(item!.channel, 'nyhetsbrev');
  assert.equal(item!.status, 'planlagt');
  restoreEnv();
}

{
  process.env.POSTIZ_ADMIN_URL = 'https://social.example.test';
  const item = mapPostizPostToCalendarItem({
    id: 'p1',
    content: 'Kort innlegg',
    publishDate: '2026-06-18T10:00:00.000Z',
    state: 'QUEUE',
    integration: { name: 'Bluesky' },
  });
  assert.ok(item);
  assert.equal(item!.status, 'planlagt');
  assert.equal(item!.subtitle, 'Bluesky');
  restoreEnv();
}

{
  const sample: EditorialCalendarItem[] = [
    {
      id: 'blogg:1',
      channel: 'blogg',
      status: 'utkast',
      title: 'A',
      calendarAt: '2026-06-10T10:00:00.000Z',
      reviewHref: 'https://cms.test/1',
      reviewHrefExternal: true,
    },
    {
      id: 'some:2',
      channel: 'some',
      status: 'planlagt',
      title: 'B',
      calendarAt: '2026-06-11T10:00:00.000Z',
      reviewHref: 'https://postiz.test/2',
      reviewHrefExternal: true,
    },
  ];

  const onlyBlogg = filterEditorialCalendarItems(sample, {
    channels: ['blogg'],
    statuses: 'alle',
    query: '',
  });
  assert.equal(onlyBlogg.length, 1);

  const grouped = groupEditorialItemsByOsloDay(sample);
  assert.ok(grouped.size >= 2);
}

assert.deepEqual(channelMetaFromFetch({ ok: false, reason: 'not_configured' }), {
  state: 'not_configured',
  message: 'Ikke konfigurert',
});

assert.deepEqual(channelMetaFromFetch({ ok: false, reason: 'unavailable' }), {
  state: 'unavailable',
  message: 'Utilgjengelig',
});

{
  delete process.env.LISTMONK_API_KEY;
  process.env.LISTMONK_ADMIN_URL = 'https://mail.example.test';
  assert.equal(isListmonkCalendarConfigured(), false);
  restoreEnv();
}

{
  process.env.LISTMONK_API_KEY = 'secret-token';
  process.env.LISTMONK_API_USER = 'redaktor';
  process.env.LISTMONK_ADMIN_URL = 'https://mail.example.test';
  assert.equal(resolveListmonkAuthHeader(), 'token redaktor:secret-token');
  assert.equal(isListmonkCalendarConfigured(), true);
  restoreEnv();
}

{
  const params = new URLSearchParams({
    from: '2026-01-01T00:00:00.000Z',
    to: '2026-12-31T23:59:59.000Z',
  });
  const window = parseCalendarWindow(params);
  assert.equal(window.from.toISOString(), '2026-01-01T00:00:00.000Z');
}

console.log('lib/admin/redaksjonell-kalender/calendar.test.ts: ok');