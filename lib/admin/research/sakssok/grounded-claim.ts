import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

/** Påstandstekst hentet direkte fra kildetekst — ingen fri tolkning. */
export function groundedExcerptFromHit(hit: SakssokSourceHit, maxLen = 280): string {
  const source = (hit.bodyText ?? hit.snippet).trim();
  if (!source) return hit.title.trim();
  const ingress = hit.snippet.trim();
  if (ingress && source.includes(ingress)) {
    return ingress.slice(0, maxLen);
  }
  return source.slice(0, maxLen);
}

export function groundedPositionText(hit: SakssokSourceHit): string {
  const excerpt = groundedExcerptFromHit(hit, 320);
  if (!hit.outlet?.trim()) return excerpt;
  const outlet = hit.outlet.trim();
  const source = (hit.bodyText ?? hit.snippet).toLowerCase();
  if (source.includes(outlet.toLowerCase())) {
    return `${outlet}: ${excerpt}`;
  }
  return excerpt;
}