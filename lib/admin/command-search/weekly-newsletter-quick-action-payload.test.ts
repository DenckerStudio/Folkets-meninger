import assert from 'node:assert/strict';
import { buildWeeklyNewsletterQuickActionCreatePayload } from '@/lib/admin/command-search/weekly-newsletter-quick-action-payload';
import { buildWeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/build-html';
import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';

const sources: WeeklyNewsletterSources = {
  generatedAt: '2026-12-26T12:00:00.000Z',
  windowLabel: 'Testvindu',
  ukensSak: {
    issueId: '123',
    title: 'Test sak',
    href: 'https://www.folkets-meninger.no/dashboard/sak/123',
    daysLeftLabel: '2 dager igjen',
  },
  searchInsight: {
    topPages: [{ path: '/dashboard/sak/1', label: 'Sak', views: 10 }],
    topSearches: [{ query: 'skatt', count: 4 }],
    whySummary: 'Kort plain intro for innboksen.',
    whySource: 'deterministic',
  },
  ordVsHandling: null,
  folkMener: null,
  hearings: [],
};

const built = buildWeeklyNewsletterDraft(sources);
const payload = buildWeeklyNewsletterQuickActionCreatePayload(built);

assert.equal(payload.body_html, built.html);
assert.equal(payload.intro_text, built.preheader);
assert.doesNotMatch(payload.intro_text, /</);
assert.equal(payload.items.length, 0);

const longHtml = `${built.html}<p>${'æ'.repeat(8500)}</p>`;
const longPayload = buildWeeklyNewsletterQuickActionCreatePayload({
  ...built,
  html: longHtml,
});
assert.equal(longPayload.body_html, longHtml);
assert.ok(longPayload.body_html.length > 8000, 'full HTML skal ikke trunkeres ved 8000 tegn');

assert.equal(
  buildWeeklyNewsletterQuickActionCreatePayload({
    ...built,
    html: '<section><p>' + 'æ'.repeat(10_000) + '</p></section>',
    preheader: '',
  }).intro_text,
  sources.searchInsight.whySummary,
);

console.log('lib/admin/command-search/weekly-newsletter-quick-action-payload.test.ts: ok');