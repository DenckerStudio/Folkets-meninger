import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as typeof globalThis & { React: typeof React }).React = React;
import { AdminRecommendationsCard } from '@/components/admin/analytics/admin-recommendations-card';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';

const snapshotReady: AdminRecommendationsLoadResult = {
  ready: true,
  snapshot: {
    id: '00000000-0000-4000-8000-00000000e2e1',
    runDate: '2026-12-14',
    generatedAt: '2026-12-14T06:00:00+01:00',
    storedAt: '2026-12-14T05:05:00.000Z',
    periodDays: 7,
    model: 'gemma4:12b-it-qat',
    sourceSummary: null,
    items: [
      {
        kind: 'issue',
        title: 'Sakssider samlet',
        reason: 'Samlet trafikk opp 139,6 % uten konkret sak.',
        priority: 1,
        metrics: {
          pageviews: 900,
          visitors: null,
          changePct: 139.6,
          previousPageviews: null,
          pageviews30d: null,
          visitors30d: null,
        },
        links: [{ label: 'Saker', path: '/dashboard/saker' }],
        ref: null,
      },
      {
        kind: 'politician',
        title: 'Ola Nordmann',
        reason: 'Profilen får mer trafikk.',
        priority: 2,
        metrics: null,
        links: [{ label: 'Profil', path: '/dashboard/politikere/42' }],
        ref: { type: 'politician', id: '42' },
      },
    ],
  },
};

const html = renderToStaticMarkup(
  React.createElement(AdminRecommendationsCard, { state: snapshotReady }),
);

assert.ok(html.includes('Anbefalinger'));
assert.ok(!html.includes('gemma4:12b-it-qat'));
assert.ok(!html.includes('modell:'));
assert.ok(html.includes('Se terskelkandidater'));
assert.ok(!html.includes('Opprett avstemning'));
assert.ok(!html.includes('Sjekk i valgomat'));
assert.ok(html.includes('Åpne profil'));
assert.ok(html.includes('900 visninger siste 7 d (+140 %)'));

console.log('admin-recommendations-card.test.ts: ok');