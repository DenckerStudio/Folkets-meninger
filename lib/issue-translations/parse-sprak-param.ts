import type { SakSprak } from '@/lib/issue-translations/types';

/** Les `sprak` fra saksside-URL (`nb` | `nn`). Ugyldig/mangler → standard bokmål. */
export function parseSakSprakParam(
  value: string | string[] | undefined,
): SakSprak | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const normalized = raw?.trim().toLowerCase();
  if (normalized === 'nn') return 'nn';
  if (normalized === 'nb') return 'nb';
  return null;
}