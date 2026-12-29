import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';

const NORWEGIAN_MONTHS: Record<string, number> = {
  januar: 1,
  februar: 2,
  mars: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
};

function isoFromParts(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return iso;
}

/** `strtngt_dokument_dato` fra Stortinget publikasjon-HTML. */
export function parseStortingetDocumentDateFromHtml(html: string): string | null {
  const meta = html.match(
    /name=['"]strtngt_dokument_dato['"]\s+content=['"](\d{4}-\d{2}-\d{2})['"]/i,
  );
  if (meta?.[1] && /^\d{4}-\d{2}-\d{2}$/.test(meta[1])) return meta[1];
  return null;
}

/** Signaturdato og nevnte datoer i dokumenttekst (siste treff prioriteres for signatur). */
export function extractIsoDateFromNorwegianDocumentText(text: string): string | null {
  const decoded = decodeHtmlEntities(text);
  const matches: string[] = [];
  const re =
    /\b(?:den\s+)?(\d{1,2})\.\s*(januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+(\d{4})\b/giu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(decoded)) !== null) {
    const month = NORWEGIAN_MONTHS[m[2]!.toLowerCase()];
    if (!month) continue;
    const iso = isoFromParts(Number(m[3]), month, Number(m[1]));
    if (iso) matches.push(iso);
  }
  if (matches.length === 0) return null;
  return matches[matches.length - 1]!;
}