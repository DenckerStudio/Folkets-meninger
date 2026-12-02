import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildWeeklyOverview,
  buildWeeklyOverviewWindow,
  countSkriftligeSporsmalInWindow,
  daysUntilOsloCalendarDeadline,
  filterHearingsWithInnspillFristWithinDays,
  filterRecentlyVotedFromSaksgang,
  filterSummariesUpdatedInWindow,
  filterVotingSoonIssues,
} from './weekly-overview';
import type { StortingetHoring } from './stortinget-horinger';
import { parseStortingetDate } from './stortinget-horinger';
import type { StortingetSakDetail } from './stortinget';

const weeklyOverviewSrc = readFileSync(join(process.cwd(), 'lib/weekly-overview.ts'), 'utf8');
const deadlineDaysMatch = weeklyOverviewSrc.match(
  /const WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS = (\d+);/,
);
assert.ok(deadlineDaysMatch, 'WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS må være definert');
const WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS = Number(deadlineDaysMatch[1]);
assert.ok(
  weeklyOverviewSrc.includes(
    'filterHearingsWithInnspillFristWithinDays(hearings, WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS, now)',
  ),
  'buildWeeklyOverview skal bruke WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS',
);

const fixedNow = new Date('2026-11-15T12:00:00.000Z');
const window = buildWeeklyOverviewWindow(fixedNow);

assert.ok(window.pastStart.getTime() < fixedNow.getTime());
assert.ok(window.futureEnd.getTime() > fixedNow.getTime());
assert.match(window.label, /Siste 7 dager/);
assert.match(window.label, /Neste 7 dager/);

const nearDeadline = parseStortingetDate('/Date(1893455940000+0200)/');
assert.ok(nearDeadline);
const days = daysUntilOsloCalendarDeadline(nearDeadline, fixedNow);
assert.ok(typeof days === 'number');

function dotnetDate(d: Date): string {
  return `/Date(${d.getTime()}+0000)/`;
}

const hearingInWindow: StortingetHoring = {
  id: 'in-window',
  horing_status: 'Aktiv',
  innspillsfrist: dotnetDate(new Date(fixedNow.getTime() + 3 * 86_400_000)),
};

const hearingOnDeadlineDay: StortingetHoring = {
  id: 'on-deadline',
  horing_status: 'Aktiv',
  innspillsfrist: dotnetDate(
    new Date(fixedNow.getTime() + WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS * 86_400_000),
  ),
};

const hearingOutside: StortingetHoring = {
  id: 'outside',
  horing_status: 'Aktiv',
  innspillsfrist: dotnetDate(
    new Date(fixedNow.getTime() + (WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS + 1) * 86_400_000),
  ),
};

const hearingFiltered = filterHearingsWithInnspillFristWithinDays(
  [hearingOutside, hearingInWindow, hearingOnDeadlineDay],
  WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS,
  fixedNow,
);

assert.deepEqual(
  hearingFiltered.map((h) => h.id),
  ['in-window', 'on-deadline'],
  'høringer utenfor WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS skal filtreres bort',
);

const votingRows = [
  {
    id: '1',
    title: 'Tidlig',
    voting_closes_at: '2026-11-18T00:00:00.000Z',
    ferdigbehandlet: false,
  },
  {
    id: '2',
    title: 'Sen',
    voting_closes_at: '2026-11-25T00:00:00.000Z',
    ferdigbehandlet: false,
  },
  {
    id: '3',
    title: 'Ferdig',
    voting_closes_at: fixedNow.toISOString(),
    ferdigbehandlet: true,
  },
];

const soon = filterVotingSoonIssues(votingRows, window);
assert.deepEqual(
  soon.map((row) => row.id),
  ['1'],
);

const staleVoteDetail = {
  id: 1,
  ferdigbehandlet: true,
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Behandling',
        saksgang_hendelse_liste: [{ id: 'VOT', dato: '01.06.2020' }],
      },
    ],
  },
} satisfies StortingetSakDetail;

const recentVoteDetail = {
  id: 2,
  ferdigbehandlet: true,
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Vedtak',
        saksgang_hendelse_liste: [{ id: 'VEDTAK', dato: '13.11.2026' }],
      },
    ],
  },
} satisfies StortingetSakDetail;

const votedRows = [
  {
    id: 'stale-sync',
    title: 'Resynket gammel sak',
    detail_json: staleVoteDetail,
  },
  {
    id: 'fresh-vote',
    title: 'Nylig votert',
    detail_json: recentVoteDetail,
  },
];

const recent = filterRecentlyVotedFromSaksgang(votedRows, window);
assert.deepEqual(
  recent.map((row) => row.id),
  ['fresh-vote'],
  'voting_closes_at=now skal ikke telle som votert denne uken uten dato i saksgangen',
);

const summaries = filterSummariesUpdatedInWindow(
  [
    { issueId: 'a', title: 'A', updatedAt: '2026-11-09T00:00:00.000Z' },
    { issueId: 'b', title: 'B', updatedAt: '2026-11-12T00:00:00.000Z' },
    { issueId: 'c', title: 'C', updatedAt: '2026-11-20T00:00:00.000Z' },
  ],
  window,
);

assert.deepEqual(
  summaries.map((row) => row.issueId),
  ['b', 'a'],
);

const sporsmalCount = countSkriftligeSporsmalInWindow(
  [
    { sendt_dato: dotnetDate(new Date(fixedNow.getTime() - 2 * 86_400_000)) },
    { sendt_dato: dotnetDate(new Date(fixedNow.getTime() - 30 * 86_400_000)) },
  ],
  window,
);

assert.equal(sporsmalCount, 1);

const emptySoon = filterVotingSoonIssues([], window);
assert.deepEqual(emptySoon, []);

void (async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('horinger')) {
      return Response.json({
        horinger_liste: [hearingOutside, hearingInWindow, hearingOnDeadlineDay],
      });
    }
    if (url.includes('skriftligesporsmal')) {
      return Response.json({ skriftligesporsmal_liste: [] });
    }
    return originalFetch(input, init);
  };

  try {
    const overview = await buildWeeklyOverview({ now: fixedNow });
    assert.deepEqual(
      overview.openHearings.map((hearing) => hearing.hearingId),
      ['in-window', 'on-deadline'],
      'buildWeeklyOverview skal bruke WEEKLY_OVERVIEW_HEARING_DEADLINE_DAYS for åpne høringer',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log('lib/weekly-overview.test.ts: ok');
})().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});