import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';

function normalizeComparable(text: string): string {
  return decodeHtmlEntities(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Avvis dokumenttitler og ultrakorte «sitater» som ikke er argumenter. */
export function isBareTitleArgument(quote: string, title: string, sourceText: string): boolean {
  const q = normalizeComparable(quote);
  if (q.length < 28) return true;
  const t = normalizeComparable(title);
  if (t && q === t) return true;
  if (t.length >= 12 && q.startsWith(t.slice(0, Math.min(t.length, 60)))) return true;
  const source = normalizeComparable(sourceText);
  if (t && q.length <= t.length + 8 && source.includes(q) && q.length < 120) {
    const idx = source.indexOf(q);
    if (idx >= 0 && idx < 400) return true;
  }
  return false;
}