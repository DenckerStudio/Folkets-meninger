import type { StortingetSak } from '@/lib/stortinget';
import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  canonicalDocumentRefKey,
  extractDocumentReferenceTokens,
  isIncompleteCanonicalDocumentRef,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import { fetchRawSakerFromStortinget } from '@/lib/stortinget-saker-cache';

export type DocumentRefSakIndex = {
  /** Kanonisk dokumentnøkkel → sak_id som bruker referansen i henvisning. */
  sakIdsByRefKey: ReadonlyMap<string, ReadonlySet<string>>;
};

export function buildDocumentRefSakIndex(
  rows: Array<{ sakId: string; henvisning?: string | null }>,
): DocumentRefSakIndex {
  const sakIdsByRefKey = new Map<string, Set<string>>();
  for (const row of rows) {
    const sakId = row.sakId.trim();
    if (!sakId) continue;
    const henvisning = row.henvisning?.trim();
    if (!henvisning) continue;
    for (const token of extractDocumentReferenceTokens(henvisning)) {
      const parsed = parseCanonicalDocumentRef(token);
      if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) continue;
      const key = canonicalDocumentRefKey(parsed);
      const bucket = sakIdsByRefKey.get(key) ?? new Set<string>();
      bucket.add(sakId);
      sakIdsByRefKey.set(key, bucket);
    }
  }
  return { sakIdsByRefKey };
}

export function buildDocumentRefSakIndexFromStortingetSaker(
  saker: Array<Pick<StortingetSak, 'id' | 'henvisning'>>,
): DocumentRefSakIndex {
  return buildDocumentRefSakIndex(
    saker.map((sak) => ({
      sakId: String(sak.id),
      henvisning: sak.henvisning,
    })),
  );
}

export function buildDocumentRefSakIndexFromSakDetails(
  details: (StortingetSakDetail | null)[],
): DocumentRefSakIndex {
  return buildDocumentRefSakIndex(
    details
      .filter((detail): detail is StortingetSakDetail => detail != null)
      .map((detail) => ({
        sakId: String(detail.id),
        henvisning: detail.henvisning,
      })),
  );
}

export function mergeDocumentRefSakIndexes(
  a: DocumentRefSakIndex,
  b: DocumentRefSakIndex,
): DocumentRefSakIndex {
  const merged = new Map<string, Set<string>>();
  for (const source of [a, b]) {
    for (const [key, ids] of source.sakIdsByRefKey) {
      const bucket = merged.get(key) ?? new Set<string>();
      for (const id of ids) bucket.add(id);
      merged.set(key, bucket);
    }
  }
  return { sakIdsByRefKey: merged };
}

export function sakIdsForDocumentRef(
  index: DocumentRefSakIndex,
  documentRef: string,
): string[] {
  const parsed = parseCanonicalDocumentRef(documentRef);
  if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) return [];
  const key = canonicalDocumentRefKey(parsed);
  return [...(index.sakIdsByRefKey.get(key) ?? [])];
}

/** Sant når referansen er knyttet til nøyaktig én sak i indeksen. */
export function isDocumentRefGloballyUnique(
  index: DocumentRefSakIndex,
  documentRef: string,
): boolean {
  return sakIdsForDocumentRef(index, documentRef).length === 1;
}

/**
 * Krever sak/PRP-lenke eller annen unik referanse når usikkerhet ikke kan utelukkes.
 * Delt (2+ saker) eller ukjent (0 treff i indeks) → true.
 */
export function documentRefRequiresSakConfirmation(
  index: DocumentRefSakIndex,
  documentRef: string,
): boolean {
  const parsed = parseCanonicalDocumentRef(documentRef);
  if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) return true;
  const count = sakIdsForDocumentRef(index, documentRef).length;
  return count !== 1;
}

/** Referansen identifiserer bare innleggets sak (globalt unik og på innlegget). */
export function isDocumentRefDistinguishingForPost(args: {
  index: DocumentRefSakIndex;
  documentRef: string;
  postSakIds: string[];
}): boolean {
  const sakIds = sakIdsForDocumentRef(args.index, args.documentRef);
  if (sakIds.length !== 1) return false;
  const only = sakIds[0];
  return args.postSakIds.some((id) => id.trim() === only);
}

export async function loadDocumentRefSakIndexForVerification(): Promise<DocumentRefSakIndex> {
  try {
    const saker = await fetchRawSakerFromStortinget();
    if (saker.length === 0) {
      return { sakIdsByRefKey: new Map() };
    }
    return buildDocumentRefSakIndexFromStortingetSaker(saker);
  } catch {
    return { sakIdsByRefKey: new Map() };
  }
}