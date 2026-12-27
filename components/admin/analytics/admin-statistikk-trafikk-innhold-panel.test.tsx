import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';
import { ANALYTICS_COLLECTION_DISABLED_TITLE } from '@/lib/analytics/collection-notice';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const readyOverview = {
  ready: true,
  user: {
    totalRegistered: 100,
    newLast7Days: 5,
    signedInLast30Days: 40,
    inactiveApprox: 10,
    inactiveDaysThreshold: 90,
    stemmePlus: 3,
  },
  links: [],
  traffic: {
    pageViews: 10,
    uniqueVisitors: 5,
    pollLandings: 1,
    shareClicks: 2,
    topPaths: [{ path: '/dashboard', views: 10 }],
    channels: [{ bucket: 'direct', views: 10 }],
    blogPaths: [],
    topAppErrors: [],
  },
};

const platformReady = {
  ready: true,
  periodDays: 30 as const,
  generatedAt: '2026-12-01T00:00:00.000Z',
  metrics: {
    users: { available: true, total: 100, periodCount: 5, inPeriod: null },
    votes: { available: true, total: 50, periodCount: 5, inPeriod: null },
    stances: { available: true, total: 10, periodCount: 1, inPeriod: null },
    issues: { available: true, total: 3, periodCount: 0, inPeriod: null },
  },
  series: [
    {
      key: '2026-12-01',
      label: '1. des.',
      users: null,
      votes: 4,
      stances: 2,
      issues: 0,
    },
  ],
};

const insightsReady: AdminTrafficInsightsResult = {
  periodDays: 30,
  rybbit: { status: 'not_configured' },
  umami: {
    status: 'not_configured',
    missingEnvKeys: ['NEXT_PUBLIC_UMAMI_WEBSITE_ID'],
  },
  mergedTopPages: [],
};

async function run(): Promise<void> {
  const priorAnalytics = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = 'false';

  const { AdminStatistikkTrafikkInnholdPanel } = await import(
    '@/components/admin/analytics/admin-statistikk-trafikk-innhold-panel'
  );

  const html = renderToStaticMarkup(
    React.createElement(AdminStatistikkTrafikkInnholdPanel, {
      periodDays: 30,
      loadState: { status: 'ready', data: readyOverview },
      platformState: { status: 'ready', data: platformReady },
      insightsState: { status: 'ready', data: insightsReady },
      umamiAdminUrl: null,
    }),
  );

  if (priorAnalytics === undefined) {
    delete process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  } else {
    process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = priorAnalytics;
  }

  const noticeCount = html.split(ANALYTICS_COLLECTION_DISABLED_TITLE).length - 1;
  assert.equal(
    noticeCount,
    1,
    `forventet nøyaktig ett besøkstelling-varsel, fant ${noticeCount}`,
  );

  console.log('components/admin/analytics/admin-statistikk-trafikk-innhold-panel.test.tsx: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});