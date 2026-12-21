import 'server-only';

import { unstable_cache } from 'next/cache';
import type { UmamiFetchFn } from '@/lib/admin/analytics/umami-admin-client.shared';
import {
  fetchUmamiWeeklyVisitorsUncached,
  type UmamiWeeklyVisitorsResult,
} from '@/lib/innsikt/umami-weekly-visitors.shared';

export type { UmamiWeeklyVisitorsResult } from '@/lib/innsikt/umami-weekly-visitors.shared';

const CACHE_TAG = 'innsikt-umami-weekly-visitors';
const REVALIDATE_SECONDS = 30 * 60;

export async function loadUmamiWeeklyVisitors(
  fetchImpl?: UmamiFetchFn,
): Promise<UmamiWeeklyVisitorsResult> {
  const cached = unstable_cache(
    async () => fetchUmamiWeeklyVisitorsUncached(fetchImpl),
    [CACHE_TAG],
    { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAG] },
  );
  return cached();
}

export async function loadUmamiWeeklyVisitorsDirect(
  fetchImpl: UmamiFetchFn,
): Promise<UmamiWeeklyVisitorsResult> {
  return fetchUmamiWeeklyVisitorsUncached(fetchImpl);
}