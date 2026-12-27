import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';

export const mockAdminOversikt: AdminOversiktPayload = {
  updatedAt: '2026-12-27T12:00:00.000Z',
  drafts: {
    status: 'ready',
    totalPending: 3,
    items: [
      {
        contentType: 'blogginnlegg',
        label: 'Blogginnlegg',
        pendingCount: 2,
        nextHref: '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=blogginnlegg:e2e-1',
        nextTitle: 'E2E bloggutkast',
      },
      {
        contentType: 'om-folkets-meninger',
        label: 'Om FM',
        pendingCount: 0,
        nextHref: null,
        nextTitle: null,
      },
      {
        contentType: 'debattutkast',
        label: 'Debattutkast',
        pendingCount: 1,
        nextHref: '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=debattutkast:e2e-2',
        nextTitle: 'E2E debatt',
      },
      {
        contentType: 'sak-utkast',
        label: 'Sak-utkast',
        pendingCount: 0,
        nextHref: null,
        nextTitle: null,
      },
      {
        contentType: 'avstemningsutkast',
        label: 'Avstemningsutkast',
        pendingCount: 0,
        nextHref: null,
        nextTitle: null,
      },
    ],
  },
  health: {
    updatedAt: '2026-12-27T12:00:00.000Z',
    n8n: { status: 'unavailable' },
    glitchtip: {
      status: 'ready',
      adminUrl: 'https://errors.example.test',
      unresolvedIssues: 0,
      unresolvedCountCapped: false,
    },
    rybbit: {
      status: 'ready',
      adminUrl: 'https://rybbit.example.test',
      periodHours: 24,
      sessions: 4,
      pageviews: 20,
      users: 3,
    },
    editorialDrafts: {
      status: 'ready',
      href: '/dashboard/admin/godkjenning',
      pendingCount: 3,
      cmsConfigured: true,
    },
    uptimeKuma: {
      status: 'ready',
      adminUrl: 'https://uptime.example.test',
      monitorsTotal: 5,
      monitorsDown: 0,
      summary: 'Alle tjenester er oppe',
    },
    localAi: {
      status: 'ready',
      model: 'gemma4:26b',
      modelAvailable: true,
      summary: 'Modellen svarer',
    },
  },
  rybbit: {
    last24Hours: {
      status: 'ready',
      adminUrl: 'https://rybbit.example.test',
      periodHours: 24,
      sessions: 4,
      pageviews: 20,
      users: 3,
    },
    last7Days: {
      status: 'ready',
      adminUrl: 'https://rybbit.example.test',
      periodHours: 168,
      sessions: 40,
      pageviews: 210,
      users: 18,
    },
  },
  votes: {
    status: 'ready',
    last24Hours: 12,
    last7Days: 88,
  },
  personvern: {
    status: 'ready',
    alerts: [
      {
        id: 'pv-e2e-1',
        createdAt: '2026-12-20T10:00:00.000Z',
        deadlineLabel: '20. januar 2027',
        daysUntilDeadline: 4,
        overdue: false,
        href: '/dashboard/admin/innhold/innspill?category=personvern&status=ny&highlight=pv-e2e-1',
      },
    ],
  },
};