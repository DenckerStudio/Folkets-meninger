import type { StortingetSakDetail } from '@/lib/stortinget';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import { getStortingetHoringPageUrl, getStortingetSakUrl } from '@/lib/stortinget-horinger';
import {
  documentReferencesCanonicallyEqual,
  extractDocumentReferenceTokens,
  findTrustedDocumentRefsInText,
} from '@/lib/blog/post-update-document-ref';

export {
  decodeHtmlEntities,
  extractDocumentReferenceTokens,
  findTrustedDocumentRefsInText,
  documentReferencesCanonicallyEqual,
  isAmbiguousSharedDocumentRef,
  isInnstDocumentRef,
} from '@/lib/blog/post-update-document-ref';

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

export function documentRefMatchesTrusted(docRef: string, trusted: string[]): boolean {
  return trusted.some((entry) => documentReferencesCanonicallyEqual(docRef, entry));
}

export function identifiersFromSakDetail(detail: StortingetSakDetail | null): string[] {
  if (!detail) return [];
  const tokens = new Set<string>();
  if (detail.henvisning?.trim()) {
    for (const part of extractDocumentReferenceTokens(detail.henvisning)) {
      tokens.add(part);
    }
    tokens.add(detail.henvisning.replace(/\s+/g, ' ').trim());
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

/** @deprecated bruk findTrustedDocumentRefsInText */
export function corpusContainsAnyExactIdentifier(corpus: string, identifiers: string[]): string[] {
  return findTrustedDocumentRefsInText(corpus, identifiers);
}