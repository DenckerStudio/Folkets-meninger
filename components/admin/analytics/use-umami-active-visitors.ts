'use client';

import { useCallback, useEffect, useState } from 'react';
import type { UmamiActiveVisitorsResult } from '@/lib/admin/analytics/umami-active';

const ACTIVE_POLL_MS = 60_000;

type ActiveState =
  | { status: 'loading'; count: number | null }
  | { status: 'ready'; count: number | null }
  | { status: 'error'; count: number | null };

export function useUmamiActiveVisitors(): { count: number | null; loading: boolean } {
  const [state, setState] = useState<ActiveState>({ status: 'loading', count: null });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/analytics/umami/active', { credentials: 'same-origin' });
      if (!res.ok) {
        setState((prev) => ({ status: 'error', count: prev.count }));
        return;
      }
      const data = (await res.json()) as UmamiActiveVisitorsResult;
      if (data.status === 'ready') {
        setState({ status: 'ready', count: data.activeVisitors });
        return;
      }
      setState({ status: 'error', count: null });
    } catch {
      setState((prev) => ({ status: 'error', count: prev.count }));
    }
  }, []);

  useEffect(() => {
    const run = () => {
      void refresh();
    };
    const timeout = window.setTimeout(run, 0);
    const interval = window.setInterval(run, ACTIVE_POLL_MS);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return {
    count: state.count,
    loading: state.status === 'loading' && state.count === null,
  };
}