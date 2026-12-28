import { normalizeBlogSlug } from '@/lib/blog/slug';

function shortHash(parts: string[]): string {
  let h = 2_166_136_261;
  const s = parts.join('\n');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16_777_619);
  }
  return (h >>> 0).toString(36).padStart(8, '0').slice(0, 10);
}

/** Stabil id for innsikt-tema (kun tittel — ikke avhengig av sortering eller relaterte signaler). */
export function stableInsightThemeId(title: string): string {
  const normalized = title.trim();
  const slug = normalizeBlogSlug(normalized) || 'tema';
  const hash = shortHash([normalized]);
  return `theme-${slug}-${hash}`;
}

export function stableFormbricksThemeId(surveyId: string, themeTitle: string): string {
  const slug = normalizeBlogSlug(themeTitle) || 'tema';
  return `fb-${normalizeBlogSlug(surveyId) || surveyId}-${slug}`;
}

export function stableArgumentkartThemeId(mapId: string): string {
  return `argumentkart-${normalizeBlogSlug(mapId) || mapId}`;
}