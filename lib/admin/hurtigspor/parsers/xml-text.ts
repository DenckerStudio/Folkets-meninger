export function stripHtmlToText(html: string): string {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Enkel RSS/Atom item-parser uten eksterne avhengigheter. */
export function parseFeedItems(xml: string): Array<{
  title: string;
  link: string;
  description: string;
  pubDate: string | null;
}> {
  const items: Array<{
    title: string;
    link: string;
    description: string;
    pubDate: string | null;
  }> = [];
  const itemBlocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  const entryBlocks =
    itemBlocks.length > 0
      ? itemBlocks
      : (xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []);

  for (const block of entryBlocks) {
    const title =
      firstTagText(block, 'title') ??
      firstTagText(block, 'summary') ??
      '';
    const link =
      firstTagText(block, 'link') ??
      firstAttrLink(block) ??
      firstTagText(block, 'id') ??
      firstTagText(block, 'guid') ??
      '';
    const description =
      firstTagText(block, 'description') ??
      firstTagText(block, 'content') ??
      firstTagText(block, 'summary') ??
      '';
    const pubDate =
      firstTagText(block, 'pubDate') ??
      firstTagText(block, 'published') ??
      firstTagText(block, 'updated') ??
      null;
    const trimmedTitle = title.trim();
    const trimmedLink = link.trim();
    if (!trimmedTitle || !trimmedLink || !/^https?:\/\//i.test(trimmedLink)) continue;
    items.push({
      title: trimmedTitle,
      link: trimmedLink,
      description: stripHtmlToText(description),
      pubDate: pubDate?.trim() || null,
    });
  }
  return items;
}

function firstTagText(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(re);
  if (!match?.[1]) return null;
  return stripHtmlToText(match[1]);
}

function firstAttrLink(block: string): string | null {
  const linkTag = block.match(/<link[^>]*>/gi)?.find((t) => /rel=["']alternate["']/i.test(t) || !/rel=/i.test(t));
  if (!linkTag) return null;
  const href = linkTag.match(/href=["']([^"']+)["']/i)?.[1];
  return href?.trim() || null;
}