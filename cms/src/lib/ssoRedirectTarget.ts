/**
 * After SSO exchange, always redirect to the public CMS origin — never derive the host
 * from `request.url` behind reverse proxies (internal hosts like 0.0.0.0:3000).
 */
export function sanitizeCmsSsoNextPath(next: string | null | undefined): string {
  const trimmed = next?.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/admin';
  }
  if (trimmed.includes('\\') || trimmed.includes('\0')) {
    return '/admin';
  }
  return trimmed;
}

export function resolveCmsSsoPostExchangeUrl(args: {
  serverUrl: string;
  next?: string | null;
}): string {
  const base = args.serverUrl.trim().replace(/\/+$/, '');
  if (!base) {
    return sanitizeCmsSsoNextPath(args.next);
  }
  const path = sanitizeCmsSsoNextPath(args.next);
  return `${base}${path}`;
}

/** Login fallback when SSO fails — still on the public CMS origin. */
export function resolveCmsSsoFailureLoginUrl(serverUrl: string): string {
  const base = serverUrl.trim().replace(/\/+$/, '');
  return base ? `${base}/admin/login` : '/admin/login';
}