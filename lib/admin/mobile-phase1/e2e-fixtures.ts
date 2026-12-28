import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import type { AdminKildeOverview } from '@/lib/admin/kilder/overview';
import type { IssueContentDraftAdminRow } from '@/lib/issue-content-drafts/admin-service';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';

export const e2eKildeOverview: AdminKildeOverview = {
  ready: true,
  generatedAt: '2026-12-27T12:00:00.000Z',
  lastChunkAt: '2026-12-26T08:00:00.000Z',
  lastIssueDocumentFetchAt: '2026-12-25T08:00:00.000Z',
  lastHearingDocumentUpdateAt: null,
  ragBySourceType: [
    {
      sourceType: 'stortinget_sak',
      corpus: 'stortinget_sak',
      documentCount: 120,
      chunkCount: 3400,
      chunks7d: 42,
      chunks30d: 180,
      chunks90d: 520,
      lastChunkAt: '2026-12-26T08:00:00.000Z',
    },
  ],
  captureBySourceType: [
    {
      sourceType: 'rss',
      sourceCount: 88,
      sources7d: 5,
      sources30d: 21,
      sources90d: 60,
      lastFetchedAt: '2026-12-27T06:00:00.000Z',
    },
  ],
};

export const e2eEmbeddingCoverage: AdminEmbeddingCoverage = {
  ready: true,
  generatedAt: '2026-12-27T12:00:00.000Z',
  legacy: null,
  v2: {
    dimension: 1024,
    ready: 3300,
    pending: 12,
    failed: 1,
    missingVector: 0,
    models: [
      { modelTag: 'bge-m3', chunkCount: 3200 },
      { modelTag: 'bge-m3@2026-01', chunkCount: 100 },
    ],
    lastRunAt: '2026-12-27T04:00:00.000Z',
  },
  issues: {
    total: 2000,
    withChunks: 1980,
    withoutChunks: 20,
    shareWithoutChunks: 0.01,
  },
  backlogHealth: null,
};

export const e2eIssueContentDrafts: IssueContentDraftAdminRow[] = [
  {
    issueId: 'e2e-sak-1',
    issueTitle: 'E2E sak med SEO-utkast',
    qualityFlag: true,
    qualityReason: 'Mangler kildehenvisning i sammendrag.',
    neutralityFlag: false,
    neutralityReason: null,
    seoDescription: 'Kort SEO-tekst for E2E.',
    tags: ['klima'],
    similarIssueIds: [],
    published: false,
    publishedAt: null,
    qualityModel: 'e2e',
    tagsModel: 'e2e',
    seoModel: 'e2e',
    qualityUpdatedAt: '2026-12-27T10:00:00.000Z',
    tagsUpdatedAt: null,
    seoUpdatedAt: '2026-12-27T10:00:00.000Z',
    updatedAt: '2026-12-27T10:00:00.000Z',
  },
];

export const e2eIssueTranslations: IssueTranslationAdminRow[] = [
  {
    issueId: 'e2e-sak-1',
    issueTitle: 'E2E sak',
    lang: 'en',
    title: 'E2E issue title',
    summary: 'Machine translated summary for review.',
    machineTranslated: true,
    published: false,
    model: 'e2e-model',
    updatedAt: '2026-12-27T09:00:00.000Z',
  },
];

export const e2eAboutPendingDrafts = [
  {
    id: 'e2e-about-1',
    slug: 'e2e-om-fm',
    title: 'E2E Om FM-utkast',
    excerpt: 'Kort utdrag for mobil test.',
    is_milestone: false,
    review_state: 'til_vurdering',
    updated_at: '2026-12-27T08:00:00.000Z',
    admin_url: 'https://cms.e2e.test/admin/collections/posts/e2e-about-1',
  },
  {
    id: 'e2e-about-2',
    slug: 'e2e-om-fm-2',
    title: 'E2E Om FM nr. 2',
    excerpt: 'Andre utkast for fokus-test.',
    is_milestone: true,
    review_state: 'til_vurdering',
    updated_at: '2026-12-27T07:00:00.000Z',
    admin_url: 'https://cms.e2e.test/admin/collections/posts/e2e-about-2',
  },
];

export const e2eHindsightOverview = {
  configured: true,
  adminUrl: 'https://hindsight.example.test',
  bankId: 'folkets-meninger',
  health: { ok: true, status: 'ok' },
  banks: [
    { id: 'folkets-meninger', name: 'Folkets Meninger' },
    { id: 'e2e-bank', name: 'E2E bank' },
  ],
};