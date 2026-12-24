/** Shared RSS 2.0 XML helpers. */

export const RSS_STYLESHEET_HREF = '/rss.xsl';

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function rssXmlProlog(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="${RSS_STYLESHEET_HREF}"?>`;
}

export function toRfc822Date(isoOrEmpty: string | null | undefined): string {
  if (!isoOrEmpty?.trim()) return '';
  const date = new Date(isoOrEmpty);
  if (Number.isNaN(date.getTime())) return '';
  return date.toUTCString();
}

type RssChannelItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  guid?: string;
  author?: string;
};

type BuildRssChannelInput = {
  channelTitle: string;
  channelLink: string;
  channelDescription: string;
  feedSelfUrl: string;
  items: RssChannelItem[];
  language?: string;
};

export function buildRss20Document({
  channelTitle,
  channelLink,
  channelDescription,
  feedSelfUrl,
  items,
  language = 'nb-no',
}: BuildRssChannelInput): string {
  const itemXml = items
    .map((item) => {
      const guid = item.guid ?? item.link;
      const authorLine = item.author
        ? `\n      <author>${escapeXml(item.author)}</author>`
        : '';
      return `
    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>${authorLine}
    </item>`;
    })
    .join('');

  return `${rssXmlProlog()}
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(channelLink)}</link>
    <description>${escapeXml(channelDescription)}</description>
    <language>${escapeXml(language)}</language>
    <atom:link href="${escapeXml(feedSelfUrl)}" rel="self" type="application/rss+xml" />
    ${itemXml}
  </channel>
</rss>`;
}