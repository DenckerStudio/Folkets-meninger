'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminRecommendationsCard } from '@/components/admin/analytics/admin-recommendations-card';
import type { AdminStatistikkTabAction } from '@/lib/admin/analytics/recommendation-actions';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | AdminRecommendationsLoadResult;

function statistikkHrefForTab(tab: AdminStatistikkTabAction): string {
  const legacy = tab === 'trafikk-innhold' ? 'trafikk' : 'feil';
  return `${adminHubRoutes.statistikk}?fane=${legacy}`;
}

export function AdminOversiktRecommendations({fetchPath='/api/admin/analytics/recommendations'}:{fetchPath?:string}) {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const res = await fetch(fetchPath, {
        credentials: 'same-origin', cache: 'no-store',
      });
      if (!res.ok) {
        setState({ status: 'error' });
        return;
      }
      const data = (await res.json()) as AdminRecommendationsLoadResult;
      setState(data);
    } catch {
      setState({ status: 'error' });
    }
  }, [fetchPath]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  return (
    <AdminRecommendationsCard
      state={state}
      compact
      onRetry={() => void load()}
      onStatTabRequest={(tab) => router.push(statistikkHrefForTab(tab))}
    />
  );
}