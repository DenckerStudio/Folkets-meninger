import { absoluteUrl } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import { buildShareTargetUrl, resolveShareUrl, type ShareTarget } from '@/lib/share/targets';

export function sakCanonicalSharePath(sakId: string): string {
  return routes.sak(sakId);
}

export function sakCanonicalShareUrl(sakId: string): string {
  return absoluteUrl(sakCanonicalSharePath(sakId));
}

export function buildSakShareText(title: string): string {
  const trimmed = title.replace(/\s+/g, ' ').trim() || 'Saken';
  return `Hva mener du? Se saken «${trimmed}» på Folkets Meninger`;
}

export function buildSakShareTargetUrl(
  target: Extract<ShareTarget, 'x' | 'bluesky'>,
  sakId: string,
  title: string,
): string {
  const url = sakCanonicalShareUrl(sakId);
  return buildShareTargetUrl(target, {
    url,
    title: title.trim() || 'Stortingssak',
    text: buildSakShareText(title),
  });
}

/** x.com intent (canonical public URL for OG preview). */
export function buildSakXShareUrl(sakId: string, title: string): string {
  const built = buildSakShareTargetUrl('x', sakId, title);
  return built.replace('https://twitter.com/', 'https://x.com/');
}

export function buildSakBlueskyShareUrl(sakId: string, title: string): string {
  return buildSakShareTargetUrl('bluesky', sakId, title);
}

export function resolveSakShareUrl(sakId: string, origin?: string | null): string {
  return resolveShareUrl(sakCanonicalSharePath(sakId), origin);
}