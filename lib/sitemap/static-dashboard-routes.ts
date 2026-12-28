import type { MetadataRoute } from 'next';
import { isPublicDonationsEnabled, isStemmePlusProductPaused } from '@/lib/product/flags';
import type { PublicListingVisibility } from '@/lib/public-pages/guest-nav-visibility';

export function buildStaticSitemapEntries(
  base: string,
  visibility: PublicListingVisibility,
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/dashboard/saker`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/dashboard/avstemninger`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/dashboard/horinger`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${base}/dashboard/politikere`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/dashboard/kalender`, changeFrequency: 'daily', priority: 0.5 },
    { url: `${base}/dashboard/sporsmal`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${base}/innspill`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/dette-snakkes-det-om`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${base}/denne-uka`, changeFrequency: 'daily', priority: 0.55 },
    { url: `${base}/blogg`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${base}/om/ai`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/om/metode`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/personvern`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/vilkar`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  if (visibility.folketsMeninger) {
    entries.push({
      url: `${base}/dashboard/folkets-meninger`,
      changeFrequency: 'daily',
      priority: 0.8,
    });
  }

  if (visibility.innsikt) {
    entries.push({
      url: `${base}/dashboard/innsikt`,
      changeFrequency: 'daily',
      priority: 0.55,
    });
  }

  if (!isStemmePlusProductPaused()) {
    entries.push({
      url: `${base}/stemme-plus`,
      changeFrequency: 'monthly',
      priority: 0.35,
    });
  }

  if (isPublicDonationsEnabled()) {
    entries.push({
      url: `${base}/stott`,
      changeFrequency: 'monthly',
      priority: 0.25,
    });
  }

  return entries;
}