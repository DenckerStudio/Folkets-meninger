import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

const CASES = [
  { caseKey: 'sak:energi-2030', relatedId: 'energi-2030', title: 'Energi og nett i 2030' },
  { caseKey: 'sak:klima-2026', relatedId: 'klima-2026', title: 'Klima og transport' },
  { caseKey: 'sak:strom-2026', relatedId: 'strom-2026', title: 'Strømpris og forbruk' },
  { caseKey: 'sak:helse-2026', relatedId: 'helse-2026', title: 'Helsekø og kapasitet' },
  { caseKey: 'sak:skole-2026', relatedId: 'skole-2026', title: 'Skole og lærermangel' },
  { caseKey: 'sak:forsvar-2026', relatedId: 'forsvar-2026', title: 'Forsvar og beredskap' },
  { caseKey: 'sak:bolig-2026', relatedId: 'bolig-2026', title: 'Boligmarkedet' },
  { caseKey: 'sak:ulovlig-2026', relatedId: 'ulovlig-2026', title: 'Ulovlighet i arbeidslivet' },
  { caseKey: 'sak:barnehage-2026', relatedId: 'barnehage-2026', title: 'Barnehageplasser' },
  { caseKey: 'sak:okonomi-2026', relatedId: 'okonomi-2026', title: 'Statsbudsjettet' },
  { caseKey: 'sak:politi-2026', relatedId: 'politi-2026', title: 'Politi og rettssikkerhet' },
  { caseKey: 'sak:fisk-2026', relatedId: 'fisk-2026', title: 'Fiskerinæringen' },
  { caseKey: 'sak:landbruk-2026', relatedId: 'landbruk-2026', title: 'Mat og landbruk' },
  { caseKey: 'sak:digital-2026', relatedId: 'digital-2026', title: 'Digitalisering av offentlig sektor' },
  { caseKey: 'sak:kunst-2026', relatedId: 'kunst-2026', title: 'Kultur og kunst' },
] as const;

const CHANNELS: PublishingSomeChannel[] = ['x', 'bluesky', 'facebook', 'linkedin'];
const STATUSES: PublishingWorkflowStatus[] = [
  'draft',
  'til_godkjenning',
  'godkjent',
  'scheduled',
  'avvist',
];

const substantiveBody =
  'Del én med nok tekst til å være meningsfull for publisering på sosiale medier.';

function baseRow(partial: Partial<SomeDraftRow>): SomeDraftRow {
  return {
    id: partial.id ?? 'e2e-some-1',
    channel: 'x',
    workflowStatus: 'draft',
    bodyText: substantiveBody,
    linkUrl: 'https://www.folkets-meninger.no/saker/energi-2030',
    hashtags: ['#folketsmeninger'],
    relatedKind: 'sak',
    relatedId: 'energi-2030',
    relatedTitle: 'Energi og nett i 2030',
    scheduledAt: null,
    postizDraftRef: null,
    generationFingerprint: 'sak:energi-2030:x',
    autoSourceKind: 'stortinget_activity',
    internalFactReceipt: { sources: [] },
    caseKey: 'sak:energi-2030',
    threadParts: [
      { partIndex: 0, bodyText: substantiveBody },
      { partIndex: 1, bodyText: 'Del to med mer innhold fra kilden.' },
    ],
    qualityGate: { ok: true, reasons: [] },
    createdAt: '2026-12-28T08:00:00.000Z',
    updatedAt: '2026-12-30T08:00:00.000Z',
    ...partial,
  };
}

/** 30+ utkast fordelt på 15 saker (inkl. tomme, sperrede og duplikater for E2E). */
export const SOME_DRAFTS_INBOX_E2E_FIXTURES: SomeDraftRow[] = (() => {
  const rows: SomeDraftRow[] = [];
  let index = 0;

  for (const [caseIndex, sak] of CASES.entries()) {
    const channel = CHANNELS[caseIndex % CHANNELS.length]!;
    const workflowStatus = STATUSES[caseIndex % STATUSES.length]!;
    const id = `e2e-some-case-${caseIndex + 1}-primary`;
    rows.push(
      baseRow({
        id,
        channel,
        workflowStatus,
        caseKey: sak.caseKey,
        relatedId: sak.relatedId,
        relatedTitle: sak.title,
        generationFingerprint: `${sak.caseKey}:${channel}`,
        bodyText: `${substantiveBody} (${sak.title}).`,
        threadParts: [
          { partIndex: 0, bodyText: `${substantiveBody} (${sak.title}).` },
          { partIndex: 1, bodyText: 'Oppfølging med ny informasjon fra Stortinget.' },
        ],
        updatedAt: new Date(Date.UTC(2026, 11, 28 - (caseIndex % 10), 9, caseIndex)).toISOString(),
        scheduledAt:
          workflowStatus === 'scheduled'
            ? new Date(Date.UTC(2027, 0, 10 + caseIndex, 8, 0)).toISOString()
            : null,
      }),
    );
    index += 1;

    if (caseIndex % 4 === 0) {
      const dupChannel = CHANNELS[(caseIndex + 1) % CHANNELS.length]!;
      rows.push(
        baseRow({
          id: `e2e-some-case-${caseIndex + 1}-dup`,
          channel: dupChannel,
          caseKey: sak.caseKey,
          relatedId: sak.relatedId,
          relatedTitle: sak.title,
          generationFingerprint: `${sak.caseKey}:${dupChannel}:dup`,
          bodyText: 'Svakere duplikatutkast som skal skjules.',
          threadParts: [{ partIndex: 0, bodyText: 'Svakere duplikatutkast som skal skjules.' }],
          qualityGate: { ok: true, reasons: [] },
          updatedAt: new Date(Date.UTC(2026, 11, 20, 8, 0)).toISOString(),
        }),
      );
      if (dupChannel === channel) {
        rows[rows.length - 1]!.channel = channel;
        rows[rows.length - 1]!.id = `e2e-some-case-${caseIndex + 1}-dup-same`;
      }
    }

    if (caseIndex % 5 === 2) {
      rows.push(
        baseRow({
          id: `e2e-some-case-${caseIndex + 1}-empty`,
          channel: CHANNELS[(caseIndex + 2) % CHANNELS.length]!,
          caseKey: sak.caseKey,
          relatedId: sak.relatedId,
          relatedTitle: sak.title,
          bodyText: '',
          threadParts: [],
          qualityGate: { ok: false, reasons: ['Tomt utkast'] },
        }),
      );
    }

    if (caseIndex % 5 === 4) {
      rows.push(
        baseRow({
          id: `e2e-some-case-${caseIndex + 1}-blocked`,
          channel: CHANNELS[(caseIndex + 3) % CHANNELS.length]!,
          caseKey: sak.caseKey,
          relatedId: sak.relatedId,
          relatedTitle: sak.title,
          bodyText: substantiveBody,
          threadParts: [{ partIndex: 0, bodyText: substantiveBody }],
          qualityGate: {
            ok: false,
            reasons: ['Tråden må ha minst to deler med ny informasjon'],
          },
        }),
      );
    }

    if (caseIndex % 6 === 1) {
      const milestoneChannel = CHANNELS[caseIndex % CHANNELS.length]!;
      rows.push(
        baseRow({
          id: `e2e-some-case-${caseIndex + 1}-milestone`,
          channel: milestoneChannel,
          caseKey: sak.caseKey,
          relatedId: sak.relatedId,
          relatedTitle: sak.title,
          bodyText: 'Milepælsutkast uten ny substans.',
          threadParts: [{ partIndex: 0, bodyText: 'Milepælsutkast uten ny substans.' }],
          qualityGate: {
            ok: false,
            reasons: ['Identisk utkast for tilsvarende milepæl finnes allerede'],
          },
          updatedAt: new Date(Date.UTC(2026, 11, 10, 8, 0)).toISOString(),
        }),
      );
    }
  }

  while (rows.length < 30) {
    const i = rows.length;
    const sak = CASES[i % CASES.length]!;
    rows.push(
      baseRow({
        id: `e2e-some-extra-${i}`,
        channel: CHANNELS[i % CHANNELS.length]!,
        caseKey: sak.caseKey,
        relatedId: sak.relatedId,
        relatedTitle: sak.title,
        bodyText: `Ekstra utkast ${i} for ${sak.title}.`,
        threadParts: [{ partIndex: 0, bodyText: `Ekstra utkast ${i} for ${sak.title}.` }],
      }),
    );
  }

  return rows;
})();