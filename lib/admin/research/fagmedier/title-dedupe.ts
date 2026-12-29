import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

/** Normaliser tittel for duplikat-sammenligning (f.eks. TU vs Digi samme sak). */
export function normalizeTitleForDedup(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[«»"']/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hitRichness(hit: SakssokSourceHit): number {
  const bodyLen = (hit.bodyText ?? hit.snippet).length;
  const dateBonus = hit.publishedAt ? 10 : 0;
  return bodyLen + dateBonus;
}

export function dedupeHitsByNormalizedTitle(hits: SakssokSourceHit[]): SakssokSourceHit[] {
  const byKey = new Map<string, SakssokSourceHit>();
  for (const hit of hits) {
    const key = normalizeTitleForDedup(hit.title);
    if (!key || key.length < 8) {
      byKey.set(`url:${hit.url}`, hit);
      continue;
    }
    const existing = byKey.get(key);
    if (!existing || hitRichness(hit) > hitRichness(existing)) {
      byKey.set(key, hit);
    }
  }
  return [...byKey.values()];
}