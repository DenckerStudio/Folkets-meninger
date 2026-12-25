import { blogRssPath } from '@/lib/blog/urls';

const RSS_REDIRECT_CACHE = 'public, max-age=3600';

/** Classic `/rss.xml` path — blogg is the primary public RSS surface. */
export function GET(_request: Request) {
  return new Response(null, {
    status: 308,
    headers: {
      Location: blogRssPath(),
      'Cache-Control': RSS_REDIRECT_CACHE,
    },
  });
}