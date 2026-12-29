import type { InteresseFagSakArticle } from '@/lib/admin/oppfanget/interesse-signaler/types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ARTICLES = 8;

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isPublicHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseOneArticle(raw: unknown): InteresseFagSakArticle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const tittel = readString(record.tittel);
  const url = readString(record.url);
  if (!tittel || !isPublicHttpUrl(url)) return null;
  const datoRaw = readString(record.dato);
  const dato = DATE_RE.test(datoRaw) ? datoRaw : '';
  const kilde = readString(record.kilde);
  const kildetype = readString(record.kildetype) || null;
  return {
    tittel,
    url,
    kilde,
    dato,
    kildetype,
  };
}

/** Defensiv parsing av `saker_json` (maks 8 artikler, kun http/https-URL-er). */
export function parseInteresseSakerJson(value: unknown): InteresseFagSakArticle[] {
  let parsed: unknown = value;
  if (typeof value === 'string' && value.trim()) {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const articles: InteresseFagSakArticle[] = [];
  for (const entry of parsed) {
    if (articles.length >= MAX_ARTICLES) break;
    const article = parseOneArticle(entry);
    if (article) articles.push(article);
  }
  return articles;
}