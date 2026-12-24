import { buildSakerRssFeed } from '@/lib/rss/saker-feed';
import { getSaker } from '@/lib/stortinget';

export const dynamic = 'force-dynamic';

const RSS_CACHE_CONTROL = 'public, max-age=300, s-maxage=600';

export async function GET() {
  const saker = await getSaker();
  const xml = buildSakerRssFeed(saker);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': RSS_CACHE_CONTROL,
    },
  });
}