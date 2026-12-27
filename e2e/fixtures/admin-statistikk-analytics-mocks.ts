const longPath =
  '/dashboard/sak/very-long-path-segment-that-should-truncate-with-ellipsis-on-mobile-viewports';

export const mockAdminOverview = {
  ready: true,
  user: {
    totalRegistered: 12840,
    newLast7Days: 42,
    signedInLast30Days: 890,
    inactiveApprox: 3200,
    inactiveDaysThreshold: 90,
    stemmePlus: 115,
  },
  links: [
    {
      id: 'link-1',
      code: 'FM-DEL-XY12',
      targetKind: 'poll',
      targetId: 'poll-abc-123456789012345',
      label: null,
      createdAt: '2026-12-01T10:00:00Z',
      creatorEmail: 'redaktor@folkets-meninger.no',
      clicks: 256,
    },
  ],
  traffic: {
    pageViews: 45200,
    uniqueVisitors: 9800,
    pollLandings: 1200,
    shareClicks: 430,
    topPaths: [
      { path: longPath, views: 9001 },
      { path: '/dashboard/folkets-meninger', views: 4400 },
    ],
    channels: [
      { bucket: 'direct', views: 5000 },
      { bucket: 'search', views: 2100 },
    ],
    blogPaths: [{ path: '/blogg/lang-artikkel-med-veldig-lang-slug-for-mobil', views: 88 }],
    topAppErrors: [{ path: '/api/missing', status: 404, count: 12 }],
  },
};

export const mockAdminPlatform = {
  ready: true,
  periodDays: 30,
  generatedAt: '2026-12-07T12:00:00.000Z',
  metrics: {
    users: {
      available: true,
      total: 12840,
      periodCount: 120,
      inPeriod: { current: 120, previous: 95, delta: 25, percentChange: 26.3 },
    },
    votes: {
      available: true,
      total: 55000,
      periodCount: 1800,
      inPeriod: { current: 1800, previous: 1600, delta: 200, percentChange: 12.5 },
    },
    stances: {
      available: true,
      total: 8200,
      periodCount: 240,
      inPeriod: { current: 240, previous: 200, delta: 40, percentChange: 20 },
    },
    issues: {
      available: true,
      total: 2400,
      periodCount: 18,
      inPeriod: { current: 18, previous: 22, delta: -4, percentChange: -18.2 },
    },
  },
  series: Array.from({ length: 30 }, (_, index) => ({
    key: `2026-11-${String(index + 1).padStart(2, '0')}`,
    label: `${index + 1}. nov.`,
    users: null,
    votes: (index % 5) + 3,
    stances: (index % 4) + 2,
    issues: index % 3,
  })),
};

export const mockAdminHttpErrors = {
  ready: true,
  days: 30,
  source: 'traefik',
  errorRowCountHuman: 40,
  errorRowCountBot: 12,
  top404: [{ pathTemplate: longPath, host: 'www.folkets-meninger.no', requestCount: 9 }],
  statusClasses: [{ statusClass: '4xx', requestCount: 40 }],
  fiveXxByDay: [{ bucketDate: '2026-12-06', requestCount: 2 }],
};

export const mockAdminRecommendations = {
  ready: true,
  snapshot: {
    id: '00000000-0000-4000-8000-00000000e2e1',
    runDate: '2026-12-14',
    generatedAt: '2026-12-14T06:00:00+01:00',
    storedAt: '2026-12-14T05:05:00.000Z',
    periodDays: 7,
    model: 'e2e-mock-local-model',
    sourceSummary: null,
    items: [
      {
        kind: 'blog_topic' as const,
        title: 'Strømpris og energipolitikk',
        reason:
          'Flere bloggartikler om energi fikk markant flere visninger siste uke, uten at temaet er løftet i redaksjonell kalender.',
        priority: 1 as const,
        metrics: {
          pageviews: 1234,
          visitors: null,
          changePct: 12,
          previousPageviews: null,
          pageviews30d: 9000,
          visitors30d: null,
        },
        links: [
          { label: 'Blogg', path: '/blogg' },
          { label: 'Artikkel', path: '/blogg/strompris-lang-slug-som-kan-brytes-pa-mobil' },
        ],
      },
      {
        kind: 'issue' as const,
        title: 'Prop. 133 L',
        reason: 'Saken har jevn trafikk fra søk og deling.',
        priority: 2 as const,
        metrics: {
          pageviews: 640,
          visitors: null,
          changePct: null,
          previousPageviews: null,
          pageviews30d: null,
          visitors30d: null,
        },
        links: [{ label: 'Saken', path: '/saker/103102' }],
      },
      {
        kind: 'issue' as const,
        title: 'Sakssider samlet',
        reason: 'Mer trafikk til saksoversikten uten enkeltstående topp-sak.',
        priority: 1 as const,
        metrics: null,
        links: [{ label: 'Utforsk', path: '/dashboard/utforsk' }],
      },
      {
        kind: 'politician' as const,
        title: 'Kari Hansen',
        reason: 'Profilen får flere besøk fra søk.',
        priority: 2 as const,
        metrics: null,
        links: [{ label: 'Profil', path: '/dashboard/politikere/TEST-POL' }],
        ref: { type: 'politician' as const, id: 'TEST-POL' },
      },
      {
        kind: 'trend' as const,
        title: 'Bolig og utleie',
        reason: 'Økende interesse på tvers av stier med «bolig» i URL.',
        priority: 2 as const,
        metrics: null,
        links: [],
      },
    ],
  },
};

const emptyTrend = { current: 0, previous: 0, delta: 0, percentChange: 0 as const };

export const mockAdminUmami = {
  status: 'ready' as const,
  periodDays: 30 as const,
  data: {
    activeVisitors: 4,
    visits: 12000,
    pageViews: 34000,
    uniqueVisitors: 8500,
    bounces: 3000,
    totalTimeSeconds: 90000,
    bounceRatePercent: 25,
    avgVisitSeconds: 8,
    comparison: {
      visits: { ...emptyTrend, current: 12000, previous: 10000, delta: 2000, percentChange: 20 },
      uniqueVisitors: { ...emptyTrend, current: 8500, previous: 8000, delta: 500, percentChange: 6.3 },
      pageViews: { ...emptyTrend, current: 34000, previous: 30000, delta: 4000, percentChange: 13.3 },
      bounceRatePercent: emptyTrend,
      avgVisitSeconds: emptyTrend,
    },
    pageviewSeries: mockAdminPlatform.series.map((point, index) => ({
      key: point.key,
      label: point.label,
      value: 80 + (index % 7),
    })),
    visitSeries: mockAdminPlatform.series.map((point, index) => ({
      key: point.key,
      label: point.label,
      value: 55 + (index % 5),
    })),
    topPages: [
      { path: longPath, views: 2200 },
      { path: '/', views: 1800 },
    ],
    topSources: [
      { source: 'https://www.google.com/search?q=folkets+meninger+very+long+query', views: 500 },
      { source: 'direct', views: 900 },
    ],
    entryPages: [{ label: '/', views: 900 }],
    exitPages: [{ label: longPath, views: 400 }],
    devices: [{ label: 'desktop', views: 7000 }],
    browsers: [{ label: 'chrome', views: 5000 }],
    countries: [{ label: 'NO', views: 6000 }],
  },
};