import { routes } from '@/lib/routes';

/** Marketing and public info pages — always light mode regardless of user theme prefs. */

export const FORCE_LIGHT_EXACT_PATHS = [
  routes.home,
  routes.innspill,
  routes.omOss,
  routes.faq,
  routes.apneData,
  routes.personvern,
  routes.vilkar,
  routes.stemmePlus,
  routes.blogg,
] as const;

export const FORCE_LIGHT_PREFIXES = ['/blogg/', '/om/'] as const;

const FORCE_LIGHT_EXACT = new Set<string>(FORCE_LIGHT_EXACT_PATHS);

export function isLandingPath(pathname: string): boolean {
  if (FORCE_LIGHT_EXACT.has(pathname)) {
    return true;
  }
  return FORCE_LIGHT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** Inline `path` check for theme-init-script (must stay in sync with isLandingPath). */
export function buildForceLightPathCheckJs(): string {
  const exactChecks = FORCE_LIGHT_EXACT_PATHS.map((path) => `path==='${path}'`).join('||');
  const prefixChecks = FORCE_LIGHT_PREFIXES.map(
    (prefix) => `path.indexOf('${prefix}')===0`,
  ).join('||');
  return [exactChecks, prefixChecks].filter(Boolean).join('||');
}