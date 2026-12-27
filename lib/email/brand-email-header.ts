import { DEFAULT_SITE_URL } from '@/lib/seo/metadata';
import { brandPng } from '@/lib/brand/paths';

/** Horizontal logo block for transactional HTML e-post (lys bakgrunn). */
export function transactionalEmailBrandLogoHtml(siteUrl: string = DEFAULT_SITE_URL): string {
  const base = siteUrl.replace(/\/+$/, '');
  const src = `${base}${brandPng.horizontalLight1080}`;
  return `<p style="margin:0 0 24px;">
  <img
    src="${src}"
    width="240"
    height="53"
    alt="Folkets Meninger"
    style="display:block;width:240px;max-width:100%;height:auto;border:0;"
  />
</p>`;
}