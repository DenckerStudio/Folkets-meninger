/** URL-parametere som ikke endrer hovedpayload (matrise/allianser). */
export const PARTIKARTET_UI_ONLY_SEARCH_KEYS = ['pairA', 'pairB', 'parti'] as const;

const DEFAULT_MAIN_FILTER_QUERY = 'period=current_session';

export function partikartetMainFilterQuery(searchParams: URLSearchParams): string {
  const params = new URLSearchParams(searchParams.toString());
  for (const key of PARTIKARTET_UI_ONLY_SEARCH_KEYS) {
    params.delete(key);
  }
  const qs = params.toString();
  return qs || DEFAULT_MAIN_FILTER_QUERY;
}

export function partikartetMainApiSearchParams(mainFilterQuery: string): URLSearchParams {
  return new URLSearchParams(mainFilterQuery);
}

export function partikartetPairApiSearchParams(
  mainFilterQuery: string,
  pairA: string,
  pairB: string,
): URLSearchParams {
  const params = new URLSearchParams(mainFilterQuery);
  params.set('pairA', pairA);
  params.set('pairB', pairB);
  return params;
}

export function partikartetApiUrl(params: URLSearchParams): string {
  const qs = params.toString();
  return qs ? `/api/dashboard/partikartet?${qs}` : `/api/dashboard/partikartet?${DEFAULT_MAIN_FILTER_QUERY}`;
}

export function partikartetPairDetailMatchesSelection(
  detail: { partyA: string; partyB: string },
  pairA: string,
  pairB: string,
): boolean {
  const a = pairA.trim();
  const b = pairB.trim();
  if (!a || !b) return false;
  return (
    (detail.partyA === a && detail.partyB === b) ||
    (detail.partyA === b && detail.partyB === a)
  );
}