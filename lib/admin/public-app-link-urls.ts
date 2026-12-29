import { isExternalHref, PUBLIC_APP_URL, routes } from '@/lib/routes';

/** Relative fm-web-ruter som skal forbli på admin-origin (ikke sendes til PUBLIC_APP_URL). */
export function shouldLinkToPublicApp(path: string): boolean {
  if (isExternalHref(path)) return false;
  if (!path.startsWith('/')) return false;
  if (path === routes.login || path.startsWith(`${routes.login}/`)) return false;
  if (path === routes.admin || path.startsWith(`${routes.admin}/`)) return false;
  return true;
}

export function publicAppPathHref(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PUBLIC_APP_URL.replace(/\/$/, '')}${normalized}`;
}

export function publicAppSakHref(issueId: string): string {
  return publicAppPathHref(routes.sak(issueId));
}

/** Offentlig kanonisk blogg-URL (fm-web), uavhengig av admin-appens env. */
export function publicBlogPostHref(slug: string): string {
  const trimmed = slug.trim();
  if (!trimmed) return '';
  return publicAppPathHref(routes.bloggPost(trimmed));
}

export function resolvePublicSiteHref(
  path: string,
  options: { usePublicApp: boolean },
): string {
  if (!options.usePublicApp || !shouldLinkToPublicApp(path)) {
    return path;
  }
  return publicAppPathHref(path);
}

export const PUBLIC_SITE_LINK_NEW_TAB = {
  target: '_blank',
  rel: 'noopener noreferrer',
} as const;