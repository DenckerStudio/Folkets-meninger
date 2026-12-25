import { routes } from '@/lib/routes';

const POLL_PATH = /^\/dashboard\/avstemninger\/([^/]+)$/;
const SAK_PATH = /^\/dashboard\/sak\/([^/]+)$/;
const BLOGG_PATH = /^\/blogg\/([^/]+)$/;

export function normalizeInsightPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutQuery = trimmed.split('?')[0]?.split('#')[0] ?? trimmed;
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  if (withLeading.length > 1 && withLeading.endsWith('/')) {
    return withLeading.slice(0, -1);
  }
  return withLeading;
}

export function humanLabelForInsightPath(path: string): string {
  const normalized = normalizeInsightPath(path);
  if (normalized === '/') return 'Forside';
  if (normalized === routes.blogg) return 'Blogg';
  if (normalized === routes.tverrsok) return 'Tverrsøk';
  if (normalized === routes.innsikt) return 'Åpen innsikt';
  if (normalized === routes.saker) return 'Saker';
  if (normalized === routes.avstemninger) return 'Avstemninger';

  const blogMatch = BLOGG_PATH.exec(normalized);
  if (blogMatch) {
    return `Blogg: ${decodeURIComponent(blogMatch[1] ?? '').replace(/-/g, ' ')}`;
  }
  const sakMatch = SAK_PATH.exec(normalized);
  if (sakMatch) {
    return `Stortingssak ${sakMatch[1]}`;
  }
  const pollMatch = POLL_PATH.exec(normalized);
  if (pollMatch) {
    return `Avstemning ${pollMatch[1]}`;
  }

  return normalized;
}