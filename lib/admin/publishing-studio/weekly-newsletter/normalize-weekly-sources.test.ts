import assert from 'node:assert/strict';
import { buildWeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/build-html';
import { weeklyNewsletterDraftFromNewsletterRow } from '@/lib/admin/publishing-studio/weekly-newsletter/from-newsletter-row';
import {
  isGeneratedWeeklyNewsletterHtml,
  normalizeWeeklySources,
  parseWeeklySourcesFromStorage,
} from '@/lib/admin/publishing-studio/weekly-newsletter/normalize-weekly-sources';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';

const minimalSources: WeeklyNewsletterSources = {
  generatedAt: '2026-12-26T12:00:00.000Z',
  windowLabel: 'Testvindu',
  ukensSak: null,
  searchInsight: {
    topPages: [],
    topSearches: [],
    whySummary: 'Kort intro.',
    whySource: 'deterministic',
  },
  ordVsHandling: null,
  folkMener: null,
  hearings: [],
};

const built = buildWeeklyNewsletterDraft(minimalSources);
assert.ok(isGeneratedWeeklyNewsletterHtml(built.html));
assert.equal(isGeneratedWeeklyNewsletterHtml('<p>Hei</p>'), false);

assert.equal(parseWeeklySourcesFromStorage(null), null);
assert.equal(parseWeeklySourcesFromStorage({}), null);

const partialN8n = { windowLabel: 'uke 52' };
const normalizedPartial = parseWeeklySourcesFromStorage(partialN8n);
assert.ok(normalizedPartial);
assert.equal(normalizedPartial.windowLabel, 'uke 52');
assert.equal(normalizedPartial.searchInsight.whySource, 'deterministic');
assert.deepEqual(normalizedPartial.searchInsight.topPages, []);

const normalizedEmpty = normalizeWeeklySources({});
assert.equal(normalizedEmpty.searchInsight.whySource, 'deterministic');
assert.equal(normalizedEmpty.searchInsight.whySummary, '');

const row: NewsletterDraftRow = {
  id: 'draft-1',
  workflowStatus: 'draft',
  draftName: '',
  subject: built.subject,
  preheader: built.preheader,
  introText: built.preheader,
  bodyHtml: built.html,
  weeklySources: null,
  storedWeeklyBlogUrls: [],
  items: [],
  scheduledAt: null,
  listmonkCampaignRef: null,
  generationFingerprint: null,
  internalFactReceipt: {},
  updatedAt: '',
  createdAt: '',
};

const weeklyFromEmptySources = weeklyNewsletterDraftFromNewsletterRow(row);
assert.ok(weeklyFromEmptySources);
assert.equal(weeklyFromEmptySources.sources.searchInsight.whySource, 'deterministic');

const rowWithEmptyJson: NewsletterDraftRow = {
  ...row,
  weeklySources: parseWeeklySourcesFromStorage({}),
};
assert.equal(rowWithEmptyJson.weeklySources, null);
const weeklyFromParse = weeklyNewsletterDraftFromNewsletterRow({
  ...row,
  weeklySources: null,
});
assert.ok(weeklyFromParse);
assert.doesNotThrow(() => {
  void weeklyFromParse!.sources.searchInsight.whySource;
});

console.log('lib/admin/publishing-studio/weekly-newsletter/normalize-weekly-sources.test.ts: ok');