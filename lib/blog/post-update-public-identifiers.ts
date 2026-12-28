import type { StortingetSakDetail } from '@/lib/stortinget';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import { getStortingetHoringPageUrl, getStortingetSakUrl } from '@/lib/stortinget-horinger';

const DOC_REF_PATTERNS: RegExp[] = [
  /\bProp\.\s*\d+\s*[A-ZÅÆØ]{0,3}\s*\([^)]+\)/giu,
  /\bInnst\.\s*\d+\s*[A-ZÅÆØ]{0,3}\s*\([^)]+\)/giu,
  /\bMeld\.\s*St\.\s*\d+\s*\([^)]+\)/giu,
  /\bDokument\s*8\s*:\s*[^\s,;.]+/giu,
];

function normalizeIdentifierToken(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function extractDocumentReferenceTokens(text: string): string[] {
  const hits = new Set<string>();
  for (const pattern of DOC_REF_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const token = normalizeIdentifierToken(match[0] ?? '');
      if (token.length >= 6) hits.add(token);
    }
  }
  return [...hits];
}

/** Document references trusted for matching external articles (no numeric sak IDs). */
export function trustedDocumentIdentifiersFromSakDetail(detail: StortingetSakDetail | null): string[] {
  if (!detail) return [];
  const tokens = new Set<string>();
  if (detail.henvisning?.trim()) {
    for (const part of extractDocumentReferenceTokens(detail.henvisning)) {
      tokens.add(part);
    }
  }
  return [...tokens];
}

export function trustedDocumentIdentifiersFromHearing(hearing: StortingetHoring | null): string[] {
  if (!hearing) return [];
  const tokens = new Set<string>();
  for (const sak of hearing.horing_sak_info_liste ?? []) {
    if (sak.sak_henvisning?.trim()) {
      for (const part of extractDocumentReferenceTokens(sak.sak_henvisning)) {
        tokens.add(part);
      }
    }
  }
  return [...tokens];
}

export function trustedDocumentIdentifiersForPost(args: {
  sakDetails: (StortingetSakDetail | null)[];
  hearings: (StortingetHoring | null)[];
}): string[] {
  const tokens = new Set<string>();
  for (const detail of args.sakDetails) {
    for (const id of trustedDocumentIdentifiersFromSakDetail(detail)) {
      tokens.add(id);
    }
  }
  for (const hearing of args.hearings) {
    for (const id of trustedDocumentIdentifiersFromHearing(hearing)) {
      tokens.add(id);
    }
  }
  return [...tokens];
}

function normalizeDocRef(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function documentRefMatchesTrusted(docRef: string, trusted: string[]): boolean {
  const normalized = normalizeDocRef(docRef);
  return trusted.some((entry) => normalizeDocRef(entry) === normalized);
}

export function identifiersFromSakDetail(detail: StortingetSakDetail | null): string[] {
  if (!detail) return [];
  const tokens = new Set<string>();
  if (detail.henvisning?.trim()) {
    for (const part of extractDocumentReferenceTokens(detail.henvisning)) {
      tokens.add(part);
    }
    tokens.add(normalizeIdentifierToken(detail.henvisning));
  }
  if (detail.id != null) tokens.add(String(detail.id));
  return [...tokens];
}

export function identifiersFromHearing(hearing: StortingetHoring | null): string[] {
  if (!hearing) return [];
  const tokens = new Set<string>();
  tokens.add(String(hearing.id));
  for (const sak of hearing.horing_sak_info_liste ?? []) {
    if (sak.sak_id != null) tokens.add(String(sak.sak_id));
    if (sak.sak_henvisning?.trim()) {
      for (const part of extractDocumentReferenceTokens(sak.sak_henvisning)) {
        tokens.add(part);
      }
    }
  }
  return [...tokens];
}

export function stortingetPageUrlsForPost(post: {
  relatedSakIds: string[];
  relatedHoringIds: string[];
}): string[] {
  const urls: string[] = [];
  for (const sakId of post.relatedSakIds) {
    urls.push(getStortingetSakUrl(sakId));
  }
  for (const horingId of post.relatedHoringIds) {
    urls.push(getStortingetHoringPageUrl(horingId));
  }
  return urls;
}

export function corpusContainsAnyExactIdentifier(corpus: string, identifiers: string[]): string[] {
  const found: string[] = [];
  for (const id of identifiers) {
    const trimmed = id.trim();
    if (!trimmed) continue;
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'iu');
    if (re.test(corpus)) found.push(trimmed);
  }
  return found;
}

export function corpusLinksToStortingetCase(corpus: string, sakIds: string[], horingIds: string[]): boolean {
  const lower = corpus.toLowerCase();
  for (const sakId of sakIds) {
    if (lower.includes(`/sak/${sakId}`) || lower.includes(`sakid=${sakId}`)) return true;
  }
  for (const horingId of horingIds) {
    if (lower.includes(`/horing/${horingId}`) || lower.includes(`horingid=${horingId}`)) return true;
  }
  return false;
}