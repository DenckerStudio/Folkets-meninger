import assert from 'node:assert/strict';
import {
  buildWeeklyNewsletterDraft,
  renderWeeklyNewsletterHtml,
} from '@/lib/admin/publishing-studio/weekly-newsletter/build-html';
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
    whySummary: 'Deterministisk test.',
    whySource: 'deterministic',
  },
  ordVsHandling: null,
  folkMener: null,
  hearings: [],
};

const draft = buildWeeklyNewsletterDraft(sources);
assert.equal(draft.sections['ukens-sak'], true);
assert.equal(draft.sections.horinger, false);
assert.match(draft.html, /Ukens Folkets Meninger/);
assert.match(draft.subject, /Test sak/);

const html = renderWeeklyNewsletterHtml(sources);
assert.match(html, /1\. Ukens viktigste sak/);
assert.match(html, /2\. Hva folk lurte på/);
assert.match(html, /5\. Høringer med frist snart/);

console.log('lib/admin/publishing-studio/weekly-newsletter/build-html.test.ts: ok');