import { test, expect } from '@playwright/test';

test.describe('Bølge 3 — img, tts og varsler', () => {
  test('/api/img rejects disallowed hosts', async ({ request }) => {
    const res = await request.get(
      '/api/img?url=' + encodeURIComponent('https://example.com/photo.jpg'),
    );
    expect(res.status()).toBe(400);
  });

  test('/api/img passthrough for allowed host without imgproxy env', async ({ request }) => {
    const source = 'https://data.stortinget.no/photo/test.jpg';
    const res = await request.get(`/api/img?url=${encodeURIComponent(source)}&w=400`, {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(302);
    expect(res.headers().location).toBe(source);
  });

  test('/api/tts returns 503 when Piper is unset', async ({ request }) => {
    const res = await request.get('/api/tts?kind=sak&id=200329');
    expect(res.status()).toBe(503);
    const body = await res.json();
    expect(body.available).toBe(false);
    expect(String(body.error)).toMatch(/ikke tilgjengelig/i);
  });

  test('/api/ops/notifications requires cron secret', async ({ request }) => {
    const res = await request.post('/api/ops/notifications', {
      data: { userId: '00000000-0000-0000-0000-000000000000', type: 'test', channel: 'categories', title: 'Test' },
    });
    expect([401, 503]).toContain(res.status());
  });

});