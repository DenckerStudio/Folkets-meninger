import assert from 'node:assert/strict';
import {
  deriveSaksgangCompactTimeline,
  SAKSGANG_COMPACT_STEPS,
} from './saksgang-stage';

const now = new Date('2026-11-19T12:00:00Z');
const NO_DATE = '01.01.0001 00:00:00';

const inKomite = {
  henvisning: 'Prop. 1 L (2025-2026)',
  ferdigbehandlet: false,
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Forslag',
        saksgang_hendelse_liste: [
          { id: 'FREMSATT', dato: '01.03.2026 00:00:00' },
          { id: 'REFS', dato: '09.04.2026 00:00:00' },
        ],
      },
      {
        navn: 'Komitebehandling',
        saksgang_hendelse_liste: [{ id: 'SENDT', dato: '09.04.2026 00:00:00' }],
      },
    ],
  },
};

const timelineKomite = deriveSaksgangCompactTimeline({
  detail: inKomite,
  treatmentStatus: 'pending',
  now,
});
assert.equal(timelineKomite.activeStepId, 'komite');
assert.equal(
  timelineKomite.steps.find((s) => s.id === 'forslag')?.status,
  'completed',
);
assert.equal(
  timelineKomite.steps.find((s) => s.id === 'komite')?.status,
  'current',
);
assert.equal(
  timelineKomite.steps.find((s) => s.id === 'innstilling')?.status,
  'upcoming',
);

const afterInnstilling = {
  ...inKomite,
  innstillingstekst: 'Innstilling fra komiteen…',
  saksgang: {
    saksgang_steg_liste: [
      ...(inKomite.saksgang?.saksgang_steg_liste ?? []),
      {
        navn: 'Innstilling',
        saksgang_hendelse_liste: [{ id: 'AVGITT', dato: '12.06.2026 00:00:00' }],
      },
    ],
  },
};
const timelineInnstilling = deriveSaksgangCompactTimeline({
  detail: afterInnstilling,
  treatmentStatus: 'pending',
  now,
});
assert.equal(timelineInnstilling.activeStepId, 'innstilling');
assert.equal(
  timelineInnstilling.steps.find((s) => s.id === 'innstilling')?.status,
  'current',
);
assert.equal(
  timelineInnstilling.steps.find((s) => s.id === 'komite')?.status,
  'completed',
);

const closed = {
  ferdigbehandlet: true,
  kortvedtak: 'Forslaget ble vedtatt.',
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Forslag',
        saksgang_hendelse_liste: [{ id: 'REFS', dato: '09.04.2026 00:00:00' }],
      },
      {
        navn: 'Komite',
        saksgang_hendelse_liste: [
          { id: 'SENDT', dato: '09.04.2026 00:00:00' },
          { id: 'AVGITT', dato: '12.06.2026 00:00:00' },
        ],
      },
      {
        navn: 'Vedtak',
        saksgang_hendelse_liste: [
          { id: 'VOT', dato: '19.06.2026 00:00:00' },
          { id: 'VEDTAK', dato: NO_DATE },
        ],
      },
    ],
  },
};
const timelineClosed = deriveSaksgangCompactTimeline({
  detail: closed,
  treatmentStatus: 'closed',
  hasVoteringer: true,
  now,
});
assert.equal(timelineClosed.activeStepId, null);
for (const id of SAKSGANG_COMPACT_STEPS) {
  assert.equal(
    timelineClosed.steps.find((s) => s.id === id)?.status,
    'completed',
    `${id} skal være fullført`,
  );
}

const sparse = deriveSaksgangCompactTimeline({
  detail: { ferdigbehandlet: false, saksgang: undefined },
  treatmentStatus: 'pending',
  now,
});
assert.equal(sparse.activeStepId, 'forslag');
assert.equal(sparse.steps.find((s) => s.id === 'forslag')?.status, 'current');
assert.ok(
  sparse.steps.every((s) => s.dateLabel == null || typeof s.dateLabel === 'string'),
  'skal ikke finne på datoer uten hendelser',
);

assert.equal(
  deriveSaksgangCompactTimeline({
    detail: { henvisning: 'Dokument 8', ferdigbehandlet: false, saksgang: undefined },
    treatmentStatus: 'pending',
    now,
  }).steps.find((s) => s.id === 'forslag')?.status,
  'completed',
  'henvisning holder forslagssteget som påbegynt/fullført',
);

console.log('lib/saker/saksgang-stage.test.ts OK');