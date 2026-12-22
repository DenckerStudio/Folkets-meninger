import assert from 'node:assert/strict';
import { trackNewsletterSubscribe } from '@/lib/analytics/newsletter-subscribe';

const calls: Array<{ event: string; data?: Record<string, string> }> = [];

const originalWindow = globalThis.window;

// @ts-expect-error test stub
globalThis.window = {
  umami: {
    track: (event: string, data?: Record<string, string>) => {
      calls.push({ event, data });
    },
  },
};

trackNewsletterSubscribe('sak_page');
assert.equal(calls.length, 1);
assert.equal(calls[0]?.event, 'newsletter_subscribe');
assert.equal(calls[0]?.data?.source, 'sak_page');

globalThis.window = originalWindow;

console.log('lib/analytics/newsletter-subscribe.test.ts ok');