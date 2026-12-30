'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { PlatformKeyMetrics } from '@/components/admin/analytics/platform-key-metrics';
import { ShareLinksTable } from '@/components/admin/analytics/share-links-table';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';
import { AdminSignupAttributionPanel } from '@/components/admin/analytics/admin-signup-attribution-panel';
import type { ShlinkShortUrlRow } from '@/lib/admin/shlink/shlink-admin-client';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminAnalyticsOverview };

type PlatformLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminPlatformMetrics };

type ShlinkState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; configured: boolean; shortUrls: ShlinkShortUrlRow[]; error?: string };

type Props = {
  periodDays: AdminStatsPeriodDays;
  loadState: LoadState;
  platformState: PlatformLoadState;
};

export function AdminStatistikkEngasjementPanel({
  periodDays,
  loadState,
  platformState,
}: Props) {
  const [shlinkState, setShlinkState] = useState<ShlinkState>({ status: 'loading' });

  const loadShlink = useCallback(async () => {
    setShlinkState({ status: 'loading' });
    try {
      const res = await fetch('/api/admin/shlink/short-urls', { credentials: 'same-origin' });
      if (!res.ok) {
        setShlinkState({ status: 'error' });
        return;
      }
      const body = (await res.json()) as {
        configured?: boolean;
        shortUrls?: ShlinkShortUrlRow[];
        error?: string;
      };
      setShlinkState({
        status: 'ready',
        configured: Boolean(body.configured),
        shortUrls: Array.isArray(body.shortUrls) ? body.shortUrls : [],
        error: typeof body.error === 'string' ? body.error : undefined,
      });
    } catch {
      setShlinkState({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadShlink();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [loadShlink]);

  return (
    <div className="min-w-0 space-y-8">
      {platformState.status === 'loading' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Laster plattformtall …
        </p>
      ) : null}
      {platformState.status === 'error' ? (
        <p className="text-sm text-destructive" role="alert">
          Kunne ikke laste plattformtall.
        </p>
      ) : null}
      {platformState.status === 'ready' && platformState.data.ready ? (
        <PlatformKeyMetrics
          data={platformState.data}
          periodDays={periodDays}
          onPeriodChange={() => {}}
          loading={false}
          showPeriodPicker={false}
        />
      ) : null}

      {loadState.status === 'loading' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Laster delingsdata …
        </p>
      ) : null}
      {loadState.status === 'error' ? (
        <p className="text-sm text-destructive" role="alert">
          Kunne ikke laste delingsdata.
        </p>
      ) : null}
      {loadState.status === 'ready' && loadState.data.ready ? (
        <ShareLinksTable links={loadState.data.links} periodDays={periodDays} />
      ) : null}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Topp kortlenker (Shlink)</h2>
        <p className="text-xs text-muted-foreground">
          Shlink viser livstidsklikk — ikke filtrert på valgt periode ({periodDays} dager).
        </p>
        {shlinkState.status === 'loading' ? (
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            Laster Shlink …
          </p>
        ) : null}
        {shlinkState.status === 'error' ? (
          <p className="mt-2 text-sm text-destructive" role="alert">
            Kunne ikke laste Shlink-lenker.
          </p>
        ) : null}
        {shlinkState.status === 'ready' && !shlinkState.configured ? (
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            Shlink er ikke konfigurert i miljøet.
          </p>
        ) : null}
        {shlinkState.status === 'ready' && shlinkState.configured && shlinkState.error ? (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {shlinkState.error}
          </p>
        ) : null}
        {shlinkState.status === 'ready' && shlinkState.configured && !shlinkState.error ? (
          <div className="mt-3">
            <ResponsiveRankedTable
              title=""
              nameLabel="Lenke"
              valueLabel="Klikk"
              rows={[...shlinkState.shortUrls]
                .sort((a, b) => b.visitCount - a.visitCount)
                .slice(0, 15)
                .map((row) => ({
                  id: row.shortCode,
                  name: row.shortUrl,
                  value: row.visitCount,
                }))}
            />
          </div>
        ) : null}
      </div>

      <AdminSignupAttributionPanel />
    </div>
  );
}