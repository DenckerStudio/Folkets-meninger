import { BLOG_AUTHOR_LABEL } from '@/lib/blog/types';
import { blogPostCanonicalUrl, blogRssPath } from '@/lib/blog/urls';
import type { BlogPostPublic } from '@/lib/blog/types';
import { buildRss20Document, toRfc822Date } from '@/lib/rss/xml';
import { SITE_NAME, getSiteUrl } from '@/lib/seo/metadata';

export function buildBlogRssFeed(posts: BlogPostPublic[]): string {
  const site = getSiteUrl();
  const feedUrl = `${site}${blogRssPath()}`;
  const items = posts.map((post) => {
    const link = blogPostCanonicalUrl(post.slug);
    return {
      title: post.title,
      link,
      description: post.excerpt,
      pubDate: toRfc822Date(post.published_at),
      author: BLOG_AUTHOR_LABEL,
    };
  });

  return buildRss20Document({
    channelTitle: `${SITE_NAME} — Blogg`,
    channelLink: `${site}/blogg`,
    channelDescription: `Nyheter og forklaringer fra ${SITE_NAME}.`,
    feedSelfUrl: feedUrl,
    items,
  });
}
