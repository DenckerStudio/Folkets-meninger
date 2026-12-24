import { blogRssPath } from '@/lib/blog/urls';
import { routes } from '@/lib/routes';
import { absoluteUrl, getSiteUrl, SITE_NAME } from '@/lib/seo/metadata';

export type RssFeedId = 'blogg' | 'saker';

export const SAKER_RSS_PATH = '/saker/rss.xml';
export const ROOT_RSS_REDIRECT_PATH = '/rss.xml';

export const RSS_FEED_LABELS: Record<RssFeedId, string> = {
  blogg: 'Blogg',
  saker: 'Stortingssaker',
};

export function sakerRssPath(): string {
  return SAKER_RSS_PATH;
}

export function rssFeedPath(feedId: RssFeedId): string {
  return feedId === 'blogg' ? blogRssPath() : sakerRssPath();
}

export function rssFeedAbsoluteUrl(feedId: RssFeedId): string {
  return absoluteUrl(rssFeedPath(feedId));
}

export function rssFeedDiscoveryTitle(feedId: RssFeedId): string {
  return `${SITE_NAME} – ${RSS_FEED_LABELS[feedId]}`;
}

export function defaultRssFeedForPath(pathname: string): RssFeedId {
  if (pathname.startsWith(routes.saker) || pathname.startsWith('/saker')) {
    return 'saker';
  }
  if (pathname.startsWith(routes.blogg)) {
    return 'blogg';
  }
  return 'blogg';
}

export function rssFeedProtocolUrl(feedAbsoluteUrl: string): string {
  const parsed = new URL(feedAbsoluteUrl);
  return `feed://${parsed.host}${parsed.pathname}${parsed.search}`;
}

export function buildFeedlySubscribeUrl(feedAbsoluteUrl: string): string {
  return `https://feedly.com/i/subscription/feed/${encodeURIComponent(feedAbsoluteUrl)}`;
}

export function buildInoreaderSubscribeUrl(feedAbsoluteUrl: string): string {
  return `https://www.inoreader.com/?add_feed=${encodeURIComponent(feedAbsoluteUrl)}`;
}

export function buildFeedbinSubscribeUrl(feedAbsoluteUrl: string): string {
  return `https://feedbin.com/?subscribe=${encodeURIComponent(feedAbsoluteUrl)}`;
}

export function buildSlackFeedSubscribeCommand(feedAbsoluteUrl: string): string {
  return `/feed subscribe ${feedAbsoluteUrl}`;
}

export function siteHomeAbsoluteUrl(): string {
  return getSiteUrl();
}