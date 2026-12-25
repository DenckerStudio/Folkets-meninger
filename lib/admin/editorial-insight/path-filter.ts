import { routes } from '@/lib/routes';
import { normalizeInsightPath } from '@/lib/admin/editorial-insight/page-labels';

const EXACT_EXCLUDED = new Set(
  [
    '/',
    routes.innspill,
    routes.saker,
    routes.blogg,
    routes.politikere,
    routes.tverrsok,
    routes.innsikt,
    routes.avstemninger,
    routes.valgomat,
    routes.omOss,
    '/om',
    '/kontakt',
    routes.personvern,
    routes.vilkar,
    '/sok',
    '/begreper',
    routes.dashboard,
    routes.admin,
  ].map((path) => normalizeInsightPath(path)),
);

const PREFIX_EXCLUDED = [
  '/admin/',
  '/api/',
  '/auth/',
  '/embed/',
  '/del/',
  '/nyhetsbrev',
  '/om/',
  '/dashboard/admin/',
].map((prefix) => prefix.toLowerCase());

const DASHBOARD_LISTING_EXACT = new Set(
  [
    routes.dashboard,
    routes.saker,
    routes.avstemninger,
    routes.politikere,
    routes.innsikt,
    routes.minSide,
    routes.valgomat,
    routes.folketsMeninger,
    routes.tverrsok,
    `${routes.dashboard}/chat`,
    `${routes.dashboard}/saker/reels`,
  ].map((path) => normalizeInsightPath(path).toLowerCase()),
);

const LISTING_SUFFIXES = [
  '/innspill',
  '/saker',
  '/blogg',
  '/politikere',
  '/begreper',
  '/sok',
  '/valgomat',
  '/avstemninger',
  '/innsikt',
];

/** Navigasjon, lister og systemstier som aldri skal i «Hva lurer folk på?». */
export function isExcludedInsightPath(rawPath: string): boolean {
  const path = normalizeInsightPath(rawPath).toLowerCase();
  if (!path || path === '/') return true;
  if (EXACT_EXCLUDED.has(path)) return true;

  for (const prefix of PREFIX_EXCLUDED) {
    if (path.startsWith(prefix)) return true;
  }

  if (DASHBOARD_LISTING_EXACT.has(path)) return true;

  if (LISTING_SUFFIXES.some((suffix) => path === suffix || path.endsWith(suffix))) {
    return true;
  }

  if (path.startsWith('/dashboard/') && !classifyConcreteDashboardPath(path)) {
    return true;
  }

  return false;
}

function classifyConcreteDashboardPath(path: string): boolean {
  return (
    /^\/dashboard\/sak\/[^/]+$/.test(path) ||
    /^\/dashboard\/avstemninger\/[^/]+$/.test(path) ||
    /^\/dashboard\/politikere\/[^/]+$/.test(path) ||
    /^\/dashboard\/folkets-meninger\/[^/]+$/.test(path) ||
    /^\/dashboard\/horinger\/[^/]+$/.test(path)
  );
}

const CONTENT_PATTERNS: Array<{ kind: InsightContentKind; re: RegExp }> = [
  { kind: 'blogg', re: /^\/blogg\/[^/]+$/ },
  { kind: 'sak', re: /^\/dashboard\/sak\/[^/]+$/ },
  { kind: 'sak', re: /^\/saker\/[^/]+$/ },
  { kind: 'sak', re: /^\/dashboard\/saker\/[^/]+$/ },
  { kind: 'begrep', re: /^\/begreper\/[^/]+$/ },
  { kind: 'politiker', re: /^\/dashboard\/politikere\/[^/]+$/ },
  { kind: 'avstemning', re: /^\/dashboard\/avstemninger\/[^/]+$/ },
  { kind: 'blogg', re: /^\/blogg\/tema\/[^/]+$/ },
];

export type InsightContentKind =
  | 'blogg'
  | 'sak'
  | 'begrep'
  | 'politiker'
  | 'avstemning'
  | 'annet';

export function classifyInsightContentPath(rawPath: string): InsightContentKind | null {
  const path = normalizeInsightPath(rawPath);
  if (isExcludedInsightPath(path)) return null;
  for (const { kind, re } of CONTENT_PATTERNS) {
    if (re.test(path)) return kind;
  }
  return null;
}

export function isConcreteInsightContentPath(rawPath: string): boolean {
  return classifyInsightContentPath(rawPath) !== null;
}