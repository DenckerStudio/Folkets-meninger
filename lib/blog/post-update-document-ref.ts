/**
 * Canonical Prop./Innst./Meld./Dokument 8 references across HTML entities and dash variants.
 */

import { decodeNamedHtmlEntities } from '@/lib/html-named-entities';

const DASH_NORMALIZE = /[\u2010-\u2015\u2212‐‑‒–—―-]/g;

export function decodeHtmlEntities(text: string): string {
  return decodeNamedHtmlEntities(
    text
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number.parseInt(num, 10)))
      .replace(/\u00a0/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&apos;/gi, "'")
      .replace(/&aring;/gi, 'å')
      .replace(/&Aring;/g, 'Å')
      .replace(/&oslash;/gi, 'ø')
      .replace(/&Oslash;/g, 'Ø')
      .replace(/&aelig;/gi, 'æ')
      .replace(/&AElig;/g, 'Æ')
      .replace(/&ouml;/gi, 'ö')
      .replace(/&szlig;/gi, 'ß'),
  );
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
  const prop =
    /\bProp\.\s*(\d+)\s*([A-ZÅÆØ]{1,2})?\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)/iu.exec(text);
  if (prop) {
    return {
      kind: 'prop',
      number: Number.parseInt(prop[1], 10),
      suffix: (prop[2] ?? '').toUpperCase(),
      sessionStart: Number.parseInt(prop[3], 10),
      sessionEnd: Number.parseInt(prop[4], 10),
    };
  }
  const innst =
    /\bInnst\.\s*(\d+)\s*([A-ZÅÆØ]{1,2})?\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)/iu.exec(text);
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
  const dok8 =
    /\bDokument\s*8\s*:?\s*(\d+)\s*([A-ZÅÆØ]{1,2})?\s*(?:\(\s*(\d{4})\s*-\s*(\d{4})\s*\))?/iu.exec(
      text,
    );
  if (dok8) {
    return {
      kind: 'dokument_8',
      number: Number.parseInt(dok8[1], 10),
      suffix: (dok8[2] ?? '').toUpperCase(),
      sessionStart: dok8[3] ? Number.parseInt(dok8[3], 10) : 0,
      sessionEnd: dok8[4] ? Number.parseInt(dok8[4], 10) : 0,
    };
  }
  return null;
}

export function canonicalDocumentRefSessionComplete(ref: CanonicalDocumentRef): boolean {
  return ref.sessionStart > 0 && ref.sessionEnd > 0;
}

/** Dokument 8 uten sesjon er for svak til sikker auto-publisering. */
export function isIncompleteCanonicalDocumentRef(ref: CanonicalDocumentRef): boolean {
  if (ref.kind === 'dokument_8') return !canonicalDocumentRefSessionComplete(ref);
  if (ref.kind === 'prop' || ref.kind === 'innst' || ref.kind === 'meld_st') {
    return !canonicalDocumentRefSessionComplete(ref);
  }
  return false;
}

export function canonicalDocumentRefKey(ref: CanonicalDocumentRef): string {
  if (ref.kind === 'dokument_8') {
    return `dokument_8:${ref.number}:${ref.suffix}:${ref.sessionStart}-${ref.sessionEnd}`;
  }
  return `${ref.kind}:${ref.number}:${ref.suffix}:${ref.sessionStart}-${ref.sessionEnd}`;
}

export function documentReferencesCanonicallyEqual(a: string, b: string): boolean {
  const ca = parseCanonicalDocumentRef(a);
  const cb = parseCanonicalDocumentRef(b);
  if (ca && cb) {
    if (isIncompleteCanonicalDocumentRef(ca) || isIncompleteCanonicalDocumentRef(cb)) {
      return false;
    }
    return canonicalDocumentRefKey(ca) === canonicalDocumentRefKey(cb);
  }
  return normalizeDocumentRefSourceText(a).toLowerCase() === normalizeDocumentRefSourceText(b).toLowerCase();
}

/** Prop. nr + sesjon fra PRP-lenke (uten bokstav-suffiks). */
export function documentReferenceMatchesPropNumberAndSession(
  trustedHenvisning: string,
  propNumber: number,
  sessionStart: number,
  sessionEnd: number,
): boolean {
  const parsed = parseCanonicalDocumentRef(trustedHenvisning);
  if (!parsed || parsed.kind !== 'prop') return false;
  return (
    parsed.number === propNumber &&
    parsed.sessionStart === sessionStart &&
    parsed.sessionEnd === sessionEnd
  );
}

/** @deprecated Bruk documentRefRequiresSakConfirmation med DocumentRefSakIndex. */
export function isAmbiguousSharedDocumentRef(
  raw: string,
  index?: { sakIdsByRefKey: ReadonlyMap<string, ReadonlySet<string>> },
): boolean {
  if (index) {
    const parsed = parseCanonicalDocumentRef(raw);
    if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) return true;
    const key = canonicalDocumentRefKey(parsed);
    const count = index.sakIdsByRefKey.get(key)?.size ?? 0;
    return count !== 1;
  }
  const parsed = parseCanonicalDocumentRef(raw);
  if (!parsed) return true;
  return true;
}

export function isInnstDocumentRef(raw: string): boolean {
  const parsed = parseCanonicalDocumentRef(raw);
  return parsed?.kind === 'innst';
}

const SESSION_YEAR =
  '\\(\\s*\\d{4}\\s*[-\u2010-\u2015\u2212‐‑‒–—―]\\s*\\d{4}\\s*\\)';
const DOC_SUFFIX = '(?:[A-ZÅÆØ]{1,2}\\s*)?';
const DOC_REF_SCAN =
  new RegExp(
    `\\b(?:Prop\\.\\s*\\d+\\s*${DOC_SUFFIX}${SESSION_YEAR}|Innst\\.\\s*\\d+\\s*${DOC_SUFFIX}${SESSION_YEAR}|Meld\\.\\s*St\\.\\s*\\d+\\s*${SESSION_YEAR}|Dokument\\s*8\\s*:?\\s*\\d+\\s*${DOC_SUFFIX}(?:${SESSION_YEAR})?)`,
    'giu',
  );

const STRICT_DOC_REF_FOR_NUMBER_STRIP = DOC_REF_SCAN;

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

/** Fjern strengt parsbare dokumentreferanser før talltreff (ikke tekst mellom prefiks og sesjon). */
export function stripDocumentReferencesForNumberCheck(text: string): string {
  const normalized = normalizeDocumentRefSourceText(text);
  STRICT_DOC_REF_FOR_NUMBER_STRIP.lastIndex = 0;
  return normalized.replace(STRICT_DOC_REF_FOR_NUMBER_STRIP, ' ');
}

export function findTrustedDocumentRefsInText(text: string, trusted: string[]): string[] {
  const found: string[] = [];
  const corpusRefs = extractDocumentReferenceTokens(text);
  for (const trustedRef of trusted) {
    const trustedParsed = parseCanonicalDocumentRef(trustedRef);
    if (trustedParsed && isIncompleteCanonicalDocumentRef(trustedParsed)) continue;
    for (const corpusRef of corpusRefs) {
      const corpusParsed = parseCanonicalDocumentRef(corpusRef);
      if (corpusParsed && isIncompleteCanonicalDocumentRef(corpusParsed)) continue;
      if (documentReferencesCanonicallyEqual(trustedRef, corpusRef)) {
        found.push(trustedRef);
        break;
      }
    }
  }
  return [...new Set(found)];
}