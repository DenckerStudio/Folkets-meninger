import type { NyhetsbrevDraftItem, NyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/types';
import { NYHETSBREV_SCHEMA_VERSION } from '@/lib/admin/nyhetsbrev/types';

export const E2E_NYHETSBREV_DRAFT_ID = 'e2e-nyhetsbrev-draft-1';

const stats = {
  newUsers: 12,
  votesCast: 340,
  windowStartIso: '2026-12-19T07:00:00.000Z',
  windowEndIso: '2026-12-26T07:00:00.000Z',
};

const items: NyhetsbrevDraftItem[] = [
  {
    id: 'blog:e2e-post',
    kind: 'blog',
    blockId: 'blogg',
    title: 'E2E blogginnlegg',
    url: 'https://www.folkets-meninger.no/blogg/e2e-post',
    eventDate: '19. desember 2026',
  },
  {
    id: 'poll:e2e-poll',
    kind: 'poll',
    blockId: 'avstemninger',
    title: 'E2E avstemning',
    url: 'https://www.folkets-meninger.no/dashboard/avstemninger',
    teaser: '120 stemmer (Ja 40 %, Nei 35 %, Blank 25 %).',
  },
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall for uka',
    url: '',
    teaser: '12 nye brukere og 340 avgitte stemmer i perioden.',
    meta: { newUsers: 12, votesCast: 340 },
  },
];

export const E2E_NYHETSBREV_WEEKLY_SOURCES: NyhetsbrevWeeklySources = {
  schemaVersion: NYHETSBREV_SCHEMA_VERSION,
  windowStartIso: stats.windowStartIso,
  windowEndIso: stats.windowEndIso,
  windowLabel: '19. desember 2026 kl. 08:00–26. desember 2026 kl. 08:00',
  generationFridayIso: '2026-12-26T07:00:00.000Z',
  blocks: [
    { id: 'blogg', title: 'Ukens blogginnlegg', itemIds: ['blog:e2e-post'] },
    { id: 'avstemninger', title: 'Nye og aktive avstemninger', itemIds: ['poll:e2e-poll'] },
    { id: 'stortinget', title: 'Viktige saker og voteringer på Stortinget', itemIds: [] },
    { id: 'tall', title: 'Tall for uka', itemIds: ['stats:week'] },
  ],
  stats,
  introSource: 'none',
  generator: 'fm-admin-weekly-auto',
  sourceWarnings: ['E2E: ett element ble droppet under generering.'],
};

export const E2E_NYHETSBREV_DRAFT = {
  id: E2E_NYHETSBREV_DRAFT_ID,
  workflowStatus: 'til_godkjenning',
  draftName: 'E2E nyhetsbrev',
  subject: 'Ukens oppsummering — E2E',
  preheader: 'E2E',
  introText: 'Kort innledning for test.',
  bodyHtml: '<p>E2E</p>',
  weeklySources: E2E_NYHETSBREV_WEEKLY_SOURCES,
  items,
  scheduledAt: null,
  listmonkCampaignRef: null,
  generationFingerprint: 'weekly_newsletter:auto-v2:2026-12-26',
  createdAt: '2026-12-26T07:00:00.000Z',
  updatedAt: '2026-12-26T07:00:00.000Z',
};