import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

const base = {
  linkUrl: 'https://www.folkets-meninger.no/saker/energi-2030',
  hashtags: ['#folketsmeninger'],
  relatedKind: 'sak' as const,
  relatedId: 'energi-2030',
  relatedTitle: 'Energi og nett i 2030',
  scheduledAt: null as string | null,
  postizDraftRef: null,
  generationFingerprint: 'sak:energi-2030',
  autoSourceKind: 'stortinget_activity',
  internalFactReceipt: { sources: [] },
  caseKey: 'sak:energi-2030',
  threadParts: [],
  qualityGate: { ok: true, reasons: [] },
  createdAt: '2026-12-28T08:00:00.000Z',
};

const CHANNELS: PublishingSomeChannel[] = ['x', 'bluesky', 'facebook', 'linkedin'];
const STATUSES: PublishingWorkflowStatus[] = [
  'draft',
  'til_godkjenning',
  'godkjent',
  'scheduled',
  'avvist',
];

function draftForIndex(index: number): SomeDraftRow {
  const channel = CHANNELS[index % CHANNELS.length]!;
  const workflowStatus = STATUSES[index % STATUSES.length]!;
  const id = `e2e-some-${index + 1}`;
  return {
    ...base,
    id,
    channel,
    workflowStatus,
    bodyText: `Utkast ${id} på ${channel} — ${workflowStatus}. Kort tekst for innboks.`,
    updatedAt: new Date(Date.UTC(2026, 11, 30 - (index % 12), 8 + (index % 10), 0)).toISOString(),
    scheduledAt:
      workflowStatus === 'scheduled'
        ? new Date(Date.UTC(2027, 0, 5 + (index % 5), 7, 0)).toISOString()
        : null,
    relatedTitle:
      index % 3 === 0 ? 'Energi og nett i 2030' : index % 3 === 1 ? 'Strømpris og forbruk' : 'Klima og transport',
    relatedId: index % 2 === 0 ? 'energi-2030' : 'klima-2026',
  };
}

/** 30 lokale SoMe-utkast for E2E (alle kanaler, blandede statuser). */
export const SOME_DRAFTS_INBOX_E2E_FIXTURES: SomeDraftRow[] = Array.from({ length: 30 }, (_, i) =>
  draftForIndex(i),
);