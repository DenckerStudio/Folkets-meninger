import type { MetadataRoute } from 'next';
import { listPublishedBlogSlugsForSitemap } from '@/lib/blog/service';
import { loadPublicListingVisibility } from '@/lib/public-pages/guest-nav-visibility';
import { getSiteUrl } from '@/lib/seo/metadata';
import { loadBlogSitemapEntriesWithCmsFallback } from '@/lib/sitemap/blog-routes';
import { buildStaticSitemapEntries } from '@/lib/sitemap/static-dashboard-routes';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const listingVisibility = await loadPublicListingVisibility();
  const staticRoutes = buildStaticSitemapEntries(base, listingVisibility);

  const blogRoutes = await loadBlogSitemapEntriesWithCmsFallback(base, () =>
    listPublishedBlogSlugsForSitemap(200),
  );

  let sakRoutes: MetadataRoute.Sitemap = [];
  try {
    const { getSakerWithCache } = await import('@/lib/stortinget-saker-cache');
    const saker = await getSakerWithCache({ includeAll: false, preferDb: true });
    sakRoutes = saker.slice(0, 500).map((sak) => ({
      url: `${base}/dashboard/sak/${encodeURIComponent(sak.id)}`,
      lastModified: sak.date ? new Date(sak.date) : undefined,
      changeFrequency: 'daily',
      priority: 0.6,
    }));
  } catch (error) {
    console.error('sitemap: klarte ikke å hente saker', error);
  }

  return [...staticRoutes, ...blogRoutes, ...sakRoutes];
}