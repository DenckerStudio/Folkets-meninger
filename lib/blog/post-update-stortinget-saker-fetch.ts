import type { StortingetSak } from '@/lib/stortinget';
import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';

const FETCH_TIMEOUT_MS = 20_000;

/** Kun blogg-oppdateringsverifisering — `sesjonid` og ingen HTTP-cache. */
export async function fetchSakerForSessionVerification(
  sesjonId: string,
): Promise<Array<Pick<StortingetSak, 'id' | 'henvisning'>>> {
  const res = await fetch(
    stortingetUrl('/eksport/saker', {
      sesjonid: sesjonId,
      format: 'json' satisfies StortingetFormat,
    }),
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    },
  );
  if (!res.ok) {
    throw new Error(`Stortinget /eksport/saker feilet for sesjon ${sesjonId}: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { saker_liste?: StortingetSak[] };
  return (data.saker_liste ?? []).map((sak) => ({
    id: sak.id,
    henvisning: sak.henvisning,
  }));
}