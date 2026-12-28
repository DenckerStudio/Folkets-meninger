import { aggregateInteresseSignaler } from '@/lib/admin/oppfanget/interesse-signaler/aggregate';
import { fetchInteresseAggregatRowsFromN8n } from '@/lib/admin/oppfanget/interesse-signaler/n8n-fetch';
import type { InteresseSignalerPayload } from '@/lib/admin/oppfanget/interesse-signaler/types';
import { formatMediumDateTime } from '@/lib/format/date';
import type { FetchFn } from '@/lib/admin/system-health/fetch-json';

function formatCollectedAtOslo(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return formatMediumDateTime(date);
}

export function buildUnavailableInteressePayload(): InteresseSignalerPayload {
  return {
    collectedAtIso: null,
    collectedAtOslo: null,
    stale: false,
    emptyTable: false,
    signalNote: 'Interessesignal, ikke offentlig mening',
    windowHours: 48,
    unavailable: true,
    latestRun: null,
    trendRunAtIso: null,
  };
}

export async function loadInteresseSignalerForAdmin(
  fetchImpl?: FetchFn,
): Promise<InteresseSignalerPayload> {
  const fetched = await fetchInteresseAggregatRowsFromN8n(fetchImpl);
  if (!fetched.ok) {
    return buildUnavailableInteressePayload();
  }

  return aggregateInteresseSignaler(fetched.rows, fetched.meta, {
    formatOslo: formatCollectedAtOslo,
  });
}