'use client';

import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminHttpErrorsOverview } from '@/lib/admin/analytics/http-errors';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import type { AdminUnlighthouseSummaryResult } from '@/lib/admin/analytics/unlighthouse-summary.shared';
import { AdminUnlighthouseScoreCards } from '@/components/admin/analytics/admin-unlighthouse-score-cards';
import { ErrorsPanel } from '@/components/admin/analytics/errors-panel';
import { isAnalyticsEnabled } from '@/lib/analytics/flags';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminAnalyticsOverview };

type EdgeLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminHttpErrorsOverview };

type UnlighthouseState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminUnlighthouseSummaryResult };

type Props = {
  periodDays: AdminStatsPeriodDays;
  loadState: LoadState;
  edgeState: EdgeLoadState;
  unlighthouseState: UnlighthouseState;
};

export function AdminStatistikkYtelseSeoPanel({
  periodDays,
  loadState,
  edgeState,
  unlighthouseState,
}: Props) {
  const trafficCollectionEnabled = isAnalyticsEnabled();
  const appLoading = loadState.status === 'loading';
  const appError = loadState.status === 'error';
  const appReady =
    loadState.status === 'ready' && Boolean(loadState.data.ready && loadState.data.traffic);
  const appErrors =
    loadState.status === 'ready' && loadState.data.ready && loadState.data.traffic
      ? loadState.data.traffic.topAppErrors
      : [];

  return (
    <div className="min-w-0 space-y-10">
      <AdminUnlighthouseScoreCards state={unlighthouseState} />
      <hr className="border-border" />
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">HTTP-feil og app-feil</h2>
        <ErrorsPanel
          periodDays={periodDays}
          collectionEnabled={trafficCollectionEnabled}
          appLoading={appLoading}
          appError={appError}
          appReady={appReady}
          appErrors={appErrors}
          edge={edgeState.status === 'ready' ? edgeState.data : null}
          edgeLoading={edgeState.status === 'loading'}
          edgeError={edgeState.status === 'error'}
        />
      </div>
    </div>
  );
}