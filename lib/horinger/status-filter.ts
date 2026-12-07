export const HORING_STATUS_FILTER_ALL = 'Alle statuser' as const;
export const HORING_STATUS_FILTER_OPEN = 'Åpen for innspill' as const;

export type HoringStatusFilter =
  | typeof HORING_STATUS_FILTER_ALL
  | typeof HORING_STATUS_FILTER_OPEN
  | 'Planlagt'
  | 'Avholdt'
  | 'Avlyst';

export const HORING_STATUS_FILTER_PARAM = 'status';

const PARAM_TO_FILTER: Record<string, HoringStatusFilter> = {
  alle: HORING_STATUS_FILTER_ALL,
  apen: HORING_STATUS_FILTER_OPEN,
  åpen: HORING_STATUS_FILTER_OPEN,
  planlagt: 'Planlagt',
  avholdt: 'Avholdt',
  avlyst: 'Avlyst',
};

const FILTER_TO_PARAM: Record<HoringStatusFilter, string | null> = {
  [HORING_STATUS_FILTER_ALL]: 'alle',
  [HORING_STATUS_FILTER_OPEN]: 'apen',
  Planlagt: 'planlagt',
  Avholdt: 'avholdt',
  Avlyst: 'avlyst',
};

export function resolveDefaultHoringStatusFilter(openHearingCount: number): HoringStatusFilter {
  return openHearingCount > 0 ? HORING_STATUS_FILTER_OPEN : HORING_STATUS_FILTER_ALL;
}

export function isHoringStatusFilter(value: string): value is HoringStatusFilter {
  return (
    value === HORING_STATUS_FILTER_ALL ||
    value === HORING_STATUS_FILTER_OPEN ||
    value === 'Planlagt' ||
    value === 'Avholdt' ||
    value === 'Avlyst'
  );
}

/** When `param` is absent, returns the default for the current open count. */
export function parseHoringStatusFilterParam(
  param: string | null,
  openHearingCount: number,
): HoringStatusFilter {
  if (!param?.trim()) {
    return resolveDefaultHoringStatusFilter(openHearingCount);
  }
  const normalized = param.trim().toLowerCase();
  const fromSlug = PARAM_TO_FILTER[normalized];
  if (fromSlug) return fromSlug;
  const trimmed = param.trim();
  if (isHoringStatusFilter(trimmed)) return trimmed;
  return resolveDefaultHoringStatusFilter(openHearingCount);
}

export function horingStatusFilterToParam(filter: HoringStatusFilter): string | null {
  return FILTER_TO_PARAM[filter];
}

export function horingStatusFilterHadExplicitParam(param: string | null): boolean {
  if (!param?.trim()) return false;
  const normalized = param.trim().toLowerCase();
  if (PARAM_TO_FILTER[normalized]) return true;
  return isHoringStatusFilter(param.trim());
}

export function searchParamsRecordToUrlSearchParams(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const entry of value) {
        params.append(key, entry);
      }
      continue;
    }
    params.set(key, value);
  }
  return params;
}

export function applyHoringStatusFilterToSearchParams(
  params: URLSearchParams,
  filter: HoringStatusFilter,
): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  const param = horingStatusFilterToParam(filter);
  if (param) {
    next.set(HORING_STATUS_FILTER_PARAM, param);
  } else {
    next.delete(HORING_STATUS_FILTER_PARAM);
  }
  return next;
}