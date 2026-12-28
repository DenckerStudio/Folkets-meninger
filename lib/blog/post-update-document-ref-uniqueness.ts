import type { StortingetSak } from '@/lib/stortinget';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import {
  canonicalDocumentRefKey,
  canonicalDocumentRefSessionComplete,
  extractDocumentReferenceTokens,
  isIncompleteCanonicalDocumentRef,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import { fetchSakerForSessionVerification } from '@/lib/blog/post-update-stortinget-saker-fetch';

export type DocumentRefSakIndex = {
  sakIdsByRefKey: ReadonlyMap<string, ReadonlySet<string>>;
  /** `full` når alle påkrevde sesjonsliste-hentinger lyktes; ellers ukjent unikhet. */
  indexTrust: 'full' | 'partial';
};

export function sessionIdFromDocumentYears(sessionStart: number, sessionEnd: number): string {
  return `${sessionStart}-${sessionEnd}`;
}

function parseStortingetSessionId(sessionId: string): { start: number; end: number } | null {
  const match = /^(\d{4})-(\d{4})$/.exec(sessionId.trim());
  if (!match) return null;
  return {
    start: Number.parseInt(match[1], 10),
    end: Number.parseInt(match[2], 10),
  };
}

export function previousStortingetSessionId(sessionId: string): string | null {
  const parsed = parseStortingetSessionId(sessionId);
  if (!parsed) return null;
  return `${parsed.start - 1}-${parsed.end - 1}`;
}

export function previousStortingetSessionIds(sessionId: string, count: number): string[] {
  const out: string[] = [];
  let cursor = sessionId.trim();
  for (let i = 0; i < count; i += 1) {
    const prev = previousStortingetSessionId(cursor);
    if (!prev) break;
    out.push(prev);
    cursor = prev;
  }
  return out;
}

export function sessionIdsFromDocumentReferenceText(text: string): string[] {
  const sessions = new Set<string>();
  for (const token of extractDocumentReferenceTokens(text)) {
    const parsed = parseCanonicalDocumentRef(token);
    if (!parsed || !canonicalDocumentRefSessionComplete(parsed)) continue;
    sessions.add(sessionIdFromDocumentYears(parsed.sessionStart, parsed.sessionEnd));
  }
  return [...sessions];
}

/** Aktiv + to foregående sesjoner + sesjoner nevnt i saker/artikkel. */
export function collectDocumentRefVerificationSessionIds(args: {
  textBundles: string[];
  activeSessionId?: string;
  priorSessionCount?: number;
}): string[] {
  const active = (args.activeSessionId ?? STORTINGET_ACTIVE_SESSION_ID).trim();
  const sessions = new Set<string>([active, ...previousStortingetSessionIds(active, args.priorSessionCount ?? 2)]);
  for (const text of args.textBundles) {
    for (const sessionId of sessionIdsFromDocumentReferenceText(text)) {
      sessions.add(sessionId);
    }
  }
  return [...sessions];
}

export function buildDocumentRefSakIndex(
  rows: Array<{ sakId: string; henvisning?: string | null }>,
  indexTrust: DocumentRefSakIndex['indexTrust'] = 'full',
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
  return { sakIdsByRefKey, indexTrust };
}

export function buildDocumentRefSakIndexFromStortingetSaker(
  saker: Array<Pick<StortingetSak, 'id' | 'henvisning'>>,
  indexTrust: DocumentRefSakIndex['indexTrust'] = 'full',
): DocumentRefSakIndex {
  return buildDocumentRefSakIndex(
    saker.map((sak) => ({
      sakId: String(sak.id),
      henvisning: sak.henvisning,
    })),
    indexTrust,
  );
}

export function buildDocumentRefSakIndexFromSakDetails(
  details: (StortingetSakDetail | null)[],
  indexTrust: DocumentRefSakIndex['indexTrust'] = 'full',
): DocumentRefSakIndex {
  return buildDocumentRefSakIndex(
    details
      .filter((detail): detail is StortingetSakDetail => detail != null)
      .map((detail) => ({
        sakId: String(detail.id),
        henvisning: detail.henvisning,
      })),
    indexTrust,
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
  return {
    sakIdsByRefKey: merged,
    indexTrust: a.indexTrust === 'full' && b.indexTrust === 'full' ? 'full' : 'partial',
  };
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

export function isDocumentRefGloballyUnique(
  index: DocumentRefSakIndex,
  documentRef: string,
): boolean {
  if (index.indexTrust !== 'full') return false;
  return sakIdsForDocumentRef(index, documentRef).length === 1;
}

export function documentRefRequiresSakConfirmation(
  index: DocumentRefSakIndex,
  documentRef: string,
): boolean {
  if (index.indexTrust !== 'full') return true;
  const parsed = parseCanonicalDocumentRef(documentRef);
  if (!parsed || isIncompleteCanonicalDocumentRef(parsed)) return true;
  const count = sakIdsForDocumentRef(index, documentRef).length;
  return count !== 1;
}

export function isDocumentRefDistinguishingForPost(args: {
  index: DocumentRefSakIndex;
  documentRef: string;
  postSakIds: string[];
}): boolean {
  if (args.index.indexTrust !== 'full') return false;
  const sakIds = sakIdsForDocumentRef(args.index, args.documentRef);
  if (sakIds.length !== 1) return false;
  const only = sakIds[0];
  return args.postSakIds.some((id) => id.trim() === only);
}

export type FetchSakerForSessionVerification = (
  sesjonId: string,
) => Promise<Array<Pick<StortingetSak, 'id' | 'henvisning'>>>;

export async function loadDocumentRefSakIndexForVerification(args: {
  sessionIds: string[];
  fetchSakerForSession?: FetchSakerForSessionVerification;
}): Promise<DocumentRefSakIndex> {
  const fetcher = args.fetchSakerForSession ?? fetchSakerForSessionVerification;
  const sessionIds = [...new Set(args.sessionIds.map((id) => id.trim()).filter(Boolean))];
  if (sessionIds.length === 0) {
    return { sakIdsByRefKey: new Map(), indexTrust: 'partial' };
  }

  let merged: DocumentRefSakIndex = { sakIdsByRefKey: new Map(), indexTrust: 'full' };
  for (const sesjonId of sessionIds) {
    try {
      const saker = await fetcher(sesjonId);
      merged = mergeDocumentRefSakIndexes(
        merged,
        buildDocumentRefSakIndexFromStortingetSaker(saker, 'full'),
      );
    } catch {
      return { ...merged, indexTrust: 'partial' };
    }
  }
  return merged;
}