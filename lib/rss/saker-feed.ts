import { routes } from '@/lib/routes';
import { SITE_NAME, absoluteUrl, getSiteUrl, truncateDescription } from '@/lib/seo/metadata';
import type { SakListItem } from '@/lib/stortinget';
import { buildRss20Document, toRfc822Date } from '@/lib/rss/xml';
import { sakerRssPath } from '@/lib/rss/feeds';

const SAKER_RSS_ITEM_LIMIT = 100;

function sakPubDate(sak: SakListItem): string {
  return toRfc822Date(sak.lastUpdatedAt ?? sak.date);
}

function sortSakerForFeed(items: SakListItem[]): SakListItem[] {
  return [...items].sort((a, b) => {
    const aTime = Date.parse(a.lastUpdatedAt ?? a.date ?? '') || 0;
    const bTime = Date.parse(b.lastUpdatedAt ?? b.date ?? '') || 0;
    return bTime - aTime;
  });
}

export function buildSakerRssFeed(saker: SakListItem[]): string {
  const site = getSiteUrl();
  const feedUrl = `${site}${sakerRssPath()}`;
  const channelLink = `${site}${routes.saker}`;

  const items = sortSakerForFeed(saker)
    .slice(0, SAKER_RSS_ITEM_LIMIT)
    .map((sak) => {
      const link = absoluteUrl(routes.sak(sak.id));
      const description = truncateDescription(sak.summary || sak.title, 300);
      return {
        title: sak.title,
        link,
        description,
        pubDate: sakPubDate(sak),
      };
    });

  return buildRss20Document({
    channelTitle: `${SITE_NAME} — Stortingssaker`,
    channelLink,
    channelDescription: `Nye og oppdaterte stortingssaker fra ${SITE_NAME}.`,
    feedSelfUrl: feedUrl,
    items,
  });
}