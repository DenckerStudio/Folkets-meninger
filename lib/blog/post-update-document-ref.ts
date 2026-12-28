/**
 * Canonical Prop./Innst./Meld./Dokument 8 references across HTML entities and dash variants.
 */

const DASH_NORMALIZE = /[\u2010-\u2015\u2212‐‑‒–—―-]/g;

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number.parseInt(num, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'");
}

export function normalizeDocumentRefSourceText(text: string): string {
  return decodeHtmlEntities(text).replace(DASH_NORMALIZE, '-').replace(/\s+/g, ' ').trim();
}

export type CanonicalDocumentRef = {
  kind: 'prop' | 'innst' | 'meld_st' | 'dokument_8';
  number: number;
  suffix: string;
  sessionStart: number;
  sessionEnd: number;
};

export function parseCanonicalDocumentRef(raw: string): CanonicalDocumentRef | null {
  const text = normalizeDocumentRefSourceText(raw);
  const prop = /\bProp\.\s*(\d+)\s*([A-ZÅÆØ])?\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)/iu.exec(text);
  if (prop) {
    return {
      kind: 'prop',
      number: Number.parseInt(prop[1], 10),
      suffix: (prop[2] ?? '').toUpperCase(),
      sessionStart: Number.parseInt(prop[3], 10),
      sessionEnd: Number.parseInt(prop[4], 10),
    };
  }
  const innst = /\bInnst\.\s*(\d+)\s*([A-ZÅÆØ])?\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)/iu.exec(text);
  if (innst) {
    return {
      kind: 'innst',
      number: Number.parseInt(innst[1], 10),
      suffix: (innst[2] ?? '').toUpperCase(),
      sessionStart: Number.parseInt(innst[3], 10),
      sessionEnd: Number.parseInt(innst[4], 10),
    };
  }
  const meld = /\bMeld\.\s*St\.\s*(\d+)\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)/iu.exec(text);
  if (meld) {
    return {
      kind: 'meld_st',
      number: Number.parseInt(meld[1], 10),
      suffix: '',
      sessionStart: Number.parseInt(meld[2], 10),
      sessionEnd: Number.parseInt(meld[3], 10),
    };
  }
  const dok8 = /\bDokument\s*8\s*:\s*([^\s,;.]+)/iu.exec(text);
  if (dok8) {
    return {
      kind: 'dokument_8',
      number: 0,
      suffix: dok8[1].trim(),
      sessionStart: 0,
      sessionEnd: 0,
    };
  }
  return null;
}

export function canonicalDocumentRefKey(ref: CanonicalDocumentRef): string {
  if (ref.kind === 'dokument_8') {
    return `dokument_8:${ref.suffix.toLowerCase()}`;
  }
  return `${ref.kind}:${ref.number}:${ref.suffix}:${ref.sessionStart}-${ref.sessionEnd}`;
}

export function documentReferencesCanonicallyEqual(a: string, b: string): boolean {
  const ca = parseCanonicalDocumentRef(a);
  const cb = parseCanonicalDocumentRef(b);
  if (ca && cb) return canonicalDocumentRefKey(ca) === canonicalDocumentRefKey(cb);
  return normalizeDocumentRefSourceText(a).toLowerCase() === normalizeDocumentRefSourceText(b).toLowerCase();
}

/** Prop. 1 S m.m. knytter seg til mange saker og identifiserer ikke én sak alene. */
export function isAmbiguousSharedDocumentRef(raw: string): boolean {
  const parsed = parseCanonicalDocumentRef(raw);
  if (!parsed) return false;
  return parsed.kind === 'prop' && parsed.number === 1 && parsed.suffix === 'S';
}

export function isInnstDocumentRef(raw: string): boolean {
  const parsed = parseCanonicalDocumentRef(raw);
  return parsed?.kind === 'innst';
}

const DOC_REF_SCAN =
  /\b(?:Prop\.|Innst\.|Meld\.\s*St\.|Dokument\s*8)\s*[^,.;(\n]{0,80}?(?:\(\s*\d{4}\s*[-\u2010-\u2015\u2212‐‑‒–—―]\s*\d{4}\s*\)|:\s*[^\s,;.]+)/giu;

export function extractDocumentReferenceTokens(text: string): string[] {
  const normalized = normalizeDocumentRefSourceText(text);
  const hits = new Set<string>();
  DOC_REF_SCAN.lastIndex = 0;
  for (const match of normalized.matchAll(DOC_REF_SCAN)) {
    const token = match[0]?.trim();
    if (token && token.length >= 6) hits.add(token);
  }
  return [...hits];
}

export function findTrustedDocumentRefsInText(text: string, trusted: string[]): string[] {
  const found: string[] = [];
  const corpusRefs = extractDocumentReferenceTokens(text);
  for (const trustedRef of trusted) {
    for (const corpusRef of corpusRefs) {
      if (documentReferencesCanonicallyEqual(trustedRef, corpusRef)) {
        found.push(trustedRef);
        break;
      }
    }
  }
  return [...new Set(found)];
}