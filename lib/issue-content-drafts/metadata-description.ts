import { truncateDescription } from '@/lib/seo/metadata';

/** Offentlig meta-beskrivelse når admin har publisert SEO-utkast. */
export function resolveSakMetadataDescription(
  publishedSeoDescription: string | null | undefined,
  fallbackDescription: string,
): string {
  const seo = publishedSeoDescription?.trim();
  if (seo) {
    return truncateDescription(seo);
  }
  return fallbackDescription;
}