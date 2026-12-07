/**
 * Umami before-send: drop sensitive routes, normalize ids in URLs and referrers.
 */

const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const EMAIL_IN_SEGMENT = /@[^/]+/;

/** Query keys that may be sent to Umami (all other query params are stripped). */
export const UMAMI_QUERY_WHITELIST = new Set(['status']);

export const UMAMI_NEVER_TRACK_PREFIXES = [
  '/dashboard/admin',
  '/dashboard/min-side',
  '/auth',
  '/profil',
  '/api',
  '/stats',
] as const;

export const UMAMI_NEVER_TRACK_EXACT = new Set([
  '/dashboard',
  '/dashboard/chat',
  '/dashboard/valgomat',
  '/dashboard/innsikt',
  '/dashboard/appens-fremtid',
  '/dashboard/stemme-plus',
  '/dashboard/utforsk/reels',
]);

/** Dashboard sections whose third path segment is a resource id. */
const DASHBOARD_DETAIL_SECTIONS = new Set([
  'sak',
  'avstemninger',
  'politikere',
  'folkets-meninger',
  'horinger',
  'sporsmal',
]);

const ALWAYS_MASK_SECOND_SEGMENT_PREFIXES = ['/del', '/embed', '/dette-snakkes-det-om'] as const;

export type UmamiBeforeSendPayload = {
  url: string;
  referrer?: string;
  [key: string]: unknown;
};

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (path.length > 1 && path.endsWith('/')) {
    return path.slice(0, -1);
  }
  return path;
}

export function segmentLooksLikeSensitiveId(segment: string): boolean {
  return (
    UUID_SEGMENT.test(segment) ||
    /^\d{4,}$/.test(segment) ||
    EMAIL_IN_SEGMENT.test(segment)
  );
}

export function shouldDropUmamiPathname(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);

  if (UMAMI_NEVER_TRACK_EXACT.has(pathname)) {
    return true;
  }

  for (const prefix of UMAMI_NEVER_TRACK_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }

  return false;
}

export function normalizeUmamiPathname(rawPathname: string): string {
  const pathname = normalizePathname(rawPathname);
  const parts = pathname.split('/').filter(Boolean);

  if (parts.length >= 3 && parts[0] === 'dashboard' && DASHBOARD_DETAIL_SECTIONS.has(parts[1]!)) {
    parts[2] = '[id]';
    return `/${parts.join('/')}`;
  }

  for (const prefix of ALWAYS_MASK_SECOND_SEGMENT_PREFIXES) {
    const prefixParts = prefix.split('/').filter(Boolean);
    if (
      parts.length >= prefixParts.length + 1 &&
      prefixParts.every((segment, index) => parts[index] === segment)
    ) {
      parts[prefixParts.length] = '[id]';
      break;
    }
  }

  const masked = parts.map((segment, index) => {
    if (index === 0) {
      return segment;
    }
    if (segmentLooksLikeSensitiveId(segment)) {
      return '[id]';
    }
    return segment;
  });

  return masked.length === 0 ? '/' : `/${masked.join('/')}`;
}

function buildUrlWithoutSensitiveQuery(url: URL, whitelist: Set<string>): string {
  const next = new URL(url.toString());
  const kept = new URLSearchParams();
  for (const [key, value] of next.searchParams.entries()) {
    if (whitelist.has(key)) {
      kept.set(key, value);
    }
  }
  next.search = kept.toString() ? `?${kept.toString()}` : '';
  next.hash = '';
  return next.toString();
}

export function sanitizeUmamiPageUrl(rawUrl: string, origin: string): string | false {
  try {
    const parsed = new URL(rawUrl, origin);
    if (shouldDropUmamiPathname(parsed.pathname)) {
      return false;
    }
    parsed.pathname = normalizeUmamiPathname(parsed.pathname);
    return buildUrlWithoutSensitiveQuery(parsed, UMAMI_QUERY_WHITELIST);
  } catch {
    return false;
  }
}

export function sanitizeUmamiReferrer(
  rawReferrer: string | undefined,
  pageOrigin: string,
): string {
  if (!rawReferrer?.trim()) {
    return '';
  }

  try {
    const parsed = new URL(rawReferrer);
    if (shouldDropUmamiPathname(parsed.pathname)) {
      return '';
    }

    if (parsed.origin !== pageOrigin) {
      return parsed.origin;
    }

    parsed.pathname = normalizeUmamiPathname(parsed.pathname);
    return buildUrlWithoutSensitiveQuery(parsed, UMAMI_QUERY_WHITELIST);
  } catch {
    return '';
  }
}

export function applyUmamiBeforeSend(
  payload: UmamiBeforeSendPayload,
  origin: string,
): UmamiBeforeSendPayload | false {
  const url = sanitizeUmamiPageUrl(payload.url, origin);
  if (url === false) {
    return false;
  }

  return {
    ...payload,
    url,
    referrer: sanitizeUmamiReferrer(
      typeof payload.referrer === 'string' ? payload.referrer : undefined,
      origin,
    ),
  };
}

/** Whether we expect a pageview to be sent (after normalization). */
export function shouldTrackUmamiPathname(rawPathname: string): boolean {
  return !shouldDropUmamiPathname(rawPathname);
}