import assert from 'node:assert/strict';
import { parseUpsertResearchIssueWeeklySummaryBody } from '@/lib/research/argument-maps/ops-schema';

const valid = parseUpsertResearchIssueWeeklySummaryBody({
  issue_id: '12345',
  iso_week: '2026-W50',
  summary: 'Kort ukesoppsummering.',
  generated_at: '2026-12-14T18:00:00+00:00',
  model: 'local',
});
assert.equal(valid.ok, true);

const badWeek = parseUpsertResearchIssueWeeklySummaryBody({
  issue_id: '12345',
  iso_week: 'uke-50',
  summary: 'Tekst',
  generated_at: '2026-12-14T18:00:00+00:00',
});
assert.equal(badWeek.ok, false);

const emptySummary = parseUpsertResearchIssueWeeklySummaryBody({
  issue_id: '12345',
  iso_week: '2026-W50',
  summary: '   ',
  generated_at: '2026-12-14T18:00:00+00:00',
});
assert.equal(emptySummary.ok, false);

const unknown = parseUpsertResearchIssueWeeklySummaryBody({
  issue_id: '12345',
  iso_week: '2026-W50',
  summary: 'Tekst',
  generated_at: '2026-12-14T18:00:00+00:00',
  published: true,
});
assert.equal(unknown.ok, false);

console.log('app/api/ops/research/argument-maps/weekly-summary/route.test.ts ok');