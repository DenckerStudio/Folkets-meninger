/**
 * Statistikk-faner (fm-admin 3A). Gamle `?fane=`-verdier beholdes via resolveAdminStatistikkTabId.
 */

export const ADMIN_STATISTIKK_TABS = [
  { id: 'trafikk-innhold', label: 'Trafikk og innhold' },
  { id: 'engasjement', label: 'Engasjement og deling' },
  { id: 'ytelse-seo', label: 'Ytelse og SEO' },
  { id: 'eksport', label: 'Eksport' },
] as const;

export type AdminStatistikkTabId = (typeof ADMIN_STATISTIKK_TABS)[number]['id'];

const LEGACY_STAT_TAB_ALIASES: Record<string, AdminStatistikkTabId> = {
  oversikt: 'trafikk-innhold',
  trafikk: 'trafikk-innhold',
  umami: 'trafikk-innhold',
  deling: 'engasjement',
  feil: 'ytelse-seo',
  verktoy: 'trafikk-innhold',
  eksport: 'eksport',
};

export function isAdminStatistikkTabId(value: string): value is AdminStatistikkTabId {
  return ADMIN_STATISTIKK_TABS.some((tab) => tab.id === value);
}

/** Resolver kanonisk fane-id fra URL (`fane`) inkl. gamle fanenavn. */
export function resolveAdminStatistikkTabId(
  raw: string | null | undefined,
): AdminStatistikkTabId {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return 'trafikk-innhold';
  }
  if (isAdminStatistikkTabId(trimmed)) {
    return trimmed;
  }
  return LEGACY_STAT_TAB_ALIASES[trimmed] ?? 'trafikk-innhold';
}

/** @deprecated Etter 3B — bruk redirect til /admin/drift i stedet for åpne seksjon på statistikk. */
export function statistikkShouldOpenDriftSection(
  _faneRaw: string | null | undefined,
  _verktoyRaw: string | null | undefined,
): boolean {
  return false;
}

/** @deprecated Flyttet til `admin/drift`. */
export const ADMIN_STATISTIKK_DRIFT_SECTION_ID = 'admin-statistikk-drift-verktoy';