import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HistoricalPollBackground } from '@/components/polls/historical-poll-background';
import { PollCard } from '@/components/polls/poll-card';
import {
  getHistoricalPollTheme, hasHistoricalPollBackground, historicalPollShareText,
  HISTORICAL_POLL_BACKGROUND_LABEL, HISTORICAL_POLL_DESCRIPTION,
} from '@/lib/polls/historical-background';
import { buildPollDetailPageMetadata, buildDelSharePageMetadata } from '@/lib/polls/page-metadata';
import { pollOgSummaryForPreview } from '@/lib/polls/share-og';
import type { PollRecord } from '@/lib/polls/types';

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const verifiedPairs = [
  ['6d4823b8-4bcb-444e-abbc-486caa8d2198', 'ad324fe5-a256-40fd-8cc7-a6cc0e37e367'],
  ['8ba3c2cd-7ab6-43f2-a6d3-8471c52e3e36', 'b6e34015-5e6f-409a-980c-cdfc97e7a4d0'],
  ['52d3b8b0-4d30-4a0e-82cb-4a26b7260cc9', '34a32f8c-1d41-4bd0-950f-ba5b4f71d889'],
  ['91c52871-6da9-435e-8ecd-b2fdb53ab872', '02b26a05-70ab-4286-abcd-4638e1dbd3ca'],
];
const original = 'Dette gjelder i dag: SYNTHETIC_ARCHIVED_TEXT\n  bevart original';
const sample: PollRecord = {
  id: verifiedPairs[0][0], title: 'Syntetisk historisk avstemning', track: 'stortinget',
  status: 'closed', neutralSummary: original, sourceUrls: [],
  stortingetIssueId: null, citizenInitiativeId: null, opensAt: null, closesAt: null,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  expiredAt: null, restoredAt: null,
};
for (const [pollId, themeId] of verifiedPairs) {
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId }), true);
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId, status: 'open' }), false, 'reopened poll unaffected');
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId, status: 'open', closesAt: '2020-01-01T00:00:00Z' }), true);
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId, status: 'draft' }), false);
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId, status: 'archived' }), false);
  assert.equal(hasHistoricalPollBackground({ ...sample, id: pollId, track: 'system' }), false);
  const theme = getHistoricalPollTheme(`research-topic:${themeId}`, original);
  assert.equal(theme?.pollId, pollId);
  assert.equal(getHistoricalPollTheme(`research-topic:${themeId}`, 'Ny kontrollert tekst.'), null, 'corrected theme unaffected');
}
assert.equal(hasHistoricalPollBackground({ ...sample, id: 'other-closed-poll' }), false);
assert.equal(getHistoricalPollTheme('research-topic:other-theme', original), null);
assert.equal(getHistoricalPollTheme(verifiedPairs[0][1], original), null);

const details = renderToStaticMarkup(React.createElement(HistoricalPollBackground, { summary: original }));
assert.match(details, /<details\b/);
assert.doesNotMatch(details, /<details[^>]*\bopen(?:\s|=|>)/);
assert.ok(details.includes(HISTORICAL_POLL_BACKGROUND_LABEL));
assert.ok(details.includes(original), 'retain exact original whitespace and historical wording in disclosure');
const totals = { ja: 4, nei: 6, blank: 1, total: 11 };
const card = renderToStaticMarkup(React.createElement(PollCard, { poll: sample, totals }));
assert.ok(card.includes(HISTORICAL_POLL_BACKGROUND_LABEL));
assert.doesNotMatch(card, /SYNTHETIC_ARCHIVED_TEXT/);
assert.match(card, /role="img"/, 'eligible closed result distribution retained');
const other = renderToStaticMarkup(React.createElement(PollCard, { poll: { ...sample, id: 'other' }, totals }));
assert.match(other, /SYNTHETIC_ARCHIVED_TEXT/);
assert.doesNotMatch(other, /Historisk bakgrunnstekst/);
assert.ok(historicalPollShareText(sample.title).includes('avsluttede avstemningen'));
assert.doesNotMatch(historicalPollShareText(sample.title), /Hva mener du\?/);

const metadata = buildPollDetailPageMetadata(sample, totals);
const del = buildDelSharePageMetadata({ poll: sample, pollId: sample.id, totals });
for (const entry of [metadata, del]) {
  assert.equal(entry.description, HISTORICAL_POLL_DESCRIPTION);
  assert.doesNotMatch(JSON.stringify(entry), /SYNTHETIC_ARCHIVED_TEXT/);
  assert.match(JSON.stringify(entry.openGraph), /historikk1/);
}
assert.match(String(buildPollDetailPageMetadata({ ...sample, id: 'other' }, totals).description), /SYNTHETIC_ARCHIVED_TEXT/);
assert.match(pollOgSummaryForPreview(sample, ['Historisk spørsmål']), /Historisk bakgrunnstekst/);
assert.doesNotMatch(pollOgSummaryForPreview(sample, ['Historisk spørsmål']), /SYNTHETIC_ARCHIVED_TEXT/);
assert.match(pollOgSummaryForPreview({ ...sample, id: 'other' }, ['Spørsmål']), /SYNTHETIC_ARCHIVED_TEXT/);
assert.equal(pollOgSummaryForPreview(sample, ['To', 'linjer']), '');

const root = process.cwd();
for (const rel of ['app/dashboard/avstemninger/[id]/page.tsx', 'app/del/[id]/page.tsx', 'app/embed/[id]/page.tsx']) {
  const src = readFileSync(join(root, rel), 'utf8');
  assert.match(src, /hasHistoricalPollBackground\(poll\)/);
  assert.match(src, /<HistoricalPollBackground summary=\{poll\.neutralSummary\}/, 'original text is not stripped in historical disclosure');
  assert.match(src, /redactPollTotalsForViewer\(totals, votingOpen, voteState\.hasVoted\)/);
}
const themePage = readFileSync(join(root, 'app/dashboard/sak/[id]/page.tsx'), 'utf8');
assert.match(themePage, /Historisk temasak:/);
assert.match(themePage, /<HistoricalPollBackground summary=\{historicalThemeText\} theme/);
console.log('historical-background.test.ts: ok');
