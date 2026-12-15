import assert from 'node:assert/strict';
import { buildStanceIssueUpdates } from '@/lib/stances/issue-updates';
import type { SakVotering } from '@/lib/alignment/types';
import type { StortingetSakDetail } from '@/lib/stortinget';

const saksgang: NonNullable<StortingetSakDetail['saksgang']>['saksgang_steg_liste'] = [
  {
    navn: 'Komite',
    saksgang_hendelse_liste: [
      { id: 'HOER', dato: '10.01.2026 00:00:00' },
      { id: 'AVGITT', dato: '20.03.2026 00:00:00' },
    ],
  },
  {
    navn: 'Vedtak',
    saksgang_hendelse_liste: [
      { id: 'VOT', dato: '05.04.2026 00:00:00' },
      { id: 'BEHS', dato: '05.04.2026 00:00:00' },
    ],
  },
];

const detail: StortingetSakDetail = {
  id: 103102,
  kortvedtak: 'Innstillingen ble vedtatt.',
  saksgang: { saksgang_steg_liste: saksgang },
};

const votering: SakVotering = {
  votering_id: 99,
  votering_tema: 'Innstillingen',
  votering_tid: '/Date(1775347200000+0200)/',
  vedtatt: true,
  antall_for: 80,
  antall_mot: 20,
  antall_ikke_tilstede: 3,
  personlig_votering: true,
};

const beforeStance = buildStanceIssueUpdates({
  issueId: '103102',
  stanceUpdatedAt: '2026-04-01T00:00:00.000Z',
  detail,
  hearings: [
    {
      id: '10001',
      start_dato: '/Date(1770076800000+0200)/',
      innspillsfrist: '/Date(1767225600000+0200)/',
    },
  ],
  voteringer: [votering],
});

assert.ok(
  beforeStance.some((event) => event.kind === 'votering' && event.detail?.includes('80 for')),
  'votering etter holdning skal vises',
);
assert.ok(
  beforeStance.every((event) => new Date(event.occurredAt).getTime() > Date.parse('2026-04-01T00:00:00.000Z')),
  'alle hendelser skal være etter holdningstidspunkt',
);
assert.equal(
  beforeStance.filter((event) => event.kind === 'horing').length,
  0,
  'høring før holdning skal ikke vises',
);

const hearingAfter = buildStanceIssueUpdates({
  issueId: '103102',
  stanceUpdatedAt: '2026-01-01T00:00:00.000Z',
  detail: { id: 1, saksgang: { saksgang_steg_liste: [] } },
  hearings: [
    {
      id: '10002',
      start_dato: '/Date(1770076800000+0200)/',
    },
  ],
  voteringer: [],
});
assert.ok(
  hearingAfter.some((event) => event.kind === 'horing' && event.link.external === false),
  'høring med id skal lenke til appen',
);

const afterEverything = buildStanceIssueUpdates({
  issueId: '103102',
  stanceUpdatedAt: '2026-12-01T00:00:00.000Z',
  detail,
  hearings: [],
  voteringer: [votering],
});

assert.deepEqual(afterEverything, [], 'ingen hendelser etter siste holdning gir tom liste');

const sorted = buildStanceIssueUpdates({
  issueId: '103102',
  stanceUpdatedAt: '2025-12-01T00:00:00.000Z',
  detail,
  hearings: [],
  voteringer: [votering],
});

for (let i = 1; i < sorted.length; i += 1) {
  const prev = new Date(sorted[i - 1].occurredAt).getTime();
  const next = new Date(sorted[i].occurredAt).getTime();
  assert.ok(prev <= next, 'hendelser skal sorteres kronologisk');
}

console.log('lib/stances/issue-updates.test.ts: ok');