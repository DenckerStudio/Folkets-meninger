import { routes } from '@/lib/routes';
import type { ArgumentSourceType } from '@/lib/research/argument-maps/innlegg-count';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Normaliser kildelenke til fm-web-sti der det er trygt (admin viser via PublicSiteLink). */
export function resolveArgumentSourceHref(
  sourceType: string,
  rawUrl: string,
): string {
  const url = rawUrl.trim();
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return url;
  if (sourceType === 'innlegg' && UUID_RE.test(url)) {
    return routes.opinion(url);
  }
  if (/^\d+$/.test(url) && (sourceType === 'merknad' || sourceType === 'innstilling')) {
    return routes.sak(url);
  }
  return url.startsWith('/') ? url : `/${url}`;
}

export function argumentSourceTypeLabel(sourceType: ArgumentSourceType): string {
  switch (sourceType) {
    case 'innlegg':
      return 'Innlegg';
    case 'merknad':
      return 'Merknad';
    case 'innstilling':
      return 'Innstilling';
    case 'ekstern':
      return 'Ekstern';
    default: {
      const _exhaustive: never = sourceType;
      return _exhaustive;
    }
  }
}