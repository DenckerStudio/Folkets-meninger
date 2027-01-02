import type { SupabaseClient } from '@supabase/supabase-js';
import { applyChunkExcerptsForChat, normalizeChunkText } from '@/lib/chat/chunk-excerpt';
import { getAnonSupabase } from '@/lib/supabase';
import { getServerSupabase } from '@/lib/supabase-server';
import type { ChatRagClient } from '@/lib/chat/rag';
import { getChatRagRpcClient } from '@/lib/chat/rag-rpc-client';
import {
  isMissingRpcByName,
  isMissingSearchChunksHybridRpcError,
  warnChatRpcError,
} from '@/lib/chat/rag-rpc-error';
import {
  fetchStortingetHoringById,
  getHoringInnspillDeadline,
  getHoringSkriftligInnspillUrl,
  getHoringTitle,
  type StortingetHoring,
} from '@/lib/stortinget-horinger';

const MAX_CHUNKS = 8;
// Both current consumers request at most eight. Bound optional callers to
// the hybrid SQL's 48/72 branch caps (2x/3x) and the exact-row rereads.
const MAX_RETRIEVAL_CHUNKS = 24;

export type HearingChunkHit = {
  chunkId: string;
  hearingId: string;
  hearingDocumentId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  documentTitle: string | null;
  documentKind: string | null;
  sourceUrl: string | null;
  rank: number;
};

export type HearingSearchMeta = {
  id: string;
  title: string;
  committee: string | null;
  deadline: string | null;
  skriftligInnspillUrl: string;
};

export type HearingDocumentSearchResult = {
  hearing: HearingSearchMeta | null;
  chunks: HearingChunkHit[];
  documentsIndexed: boolean | null;
  note: string | null;
  guidance: string | null;
};

type ChunkRow = Record<string, unknown>;
type RetrievalKind = 'hybrid' | 'lexical';

function record(value: unknown): ChunkRow | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as ChunkRow : null;
}

function uuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function officialHearingId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,11}$/.test(value);
}

function nonemptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value === value.trim();
}

function sourceText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

// Same URL policy as case retrieval: only bounded absolute HTTP(S), no credentials.
function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username && !url.password ? value.trim() : null;
  } catch {
    return null;
  }
}

function warnHearingRpcError(context: string, error: unknown): void {
  warnChatRpcError(`hearing-rag:${context}`, error as { code?: string; message?: string });
}

export function isMissingHearingHybridRpcError(error: unknown): boolean {
  return isMissingSearchChunksHybridRpcError(error as { code?: string; message?: string });
}

export function isMissingHearingDocumentSearchRpcError(error: unknown): boolean {
  return isMissingRpcByName(
    error as { code?: string; message?: string },
    'search_hearing_document_chunks_text',
  );
}

export function hearingSearchNoteForEmptyChunks(args: {
  documentsIndexed: boolean | null;
  verificationHeld?: boolean;
}): { note: string; guidance: string | null } {
  if (args.verificationHeld || args.documentsIndexed === null) {
    return {
      note: 'Kunne ikke bekrefte høringsdokumentene eller dokumentutdragene nå. Ingen uverifiserte utdrag brukes. Prøv igjen senere, eller bruk findHearingsForSak / listOpenHearings for oversikt.',
      guidance: 'Ikke tolk manglende verifisering som at høringen ikke har dokumenter. Bruk findHearingsForSak eller listOpenHearings for tittel, komité og frist.',
    };
  }
  if (!args.documentsIndexed) {
    return {
      note:
        'Høringsdokumentene er ikke indeksert i databasen ennå, så det finnes ingen tekstutdrag å søke i. Bruk verktøyene findHearingsForSak eller listOpenHearings for tittel, frist, komité og lenke til skriftlig innspill.',
      guidance:
        'Kall findHearingsForSak eller listOpenHearings for å svare på hva høringen handler om og når fristen er.',
    };
  }
  return {
    note:
      'Fant ingen dokumentutdrag i høringskildene som matcher spørringen. Prøv andre søkeord, eller bruk findHearingsForSak / listOpenHearings for oversikt.',
    guidance: null,
  };
}

export function hearingChunkDocumentLabel(chunk: Pick<HearingChunkHit, 'documentTitle' | 'hearingId'>): string {
  if (chunk.documentTitle?.trim()) return chunk.documentTitle.trim();
  return chunk.hearingId ? 'Høringsdokument' : 'Dokument';
}

export function hearingMetaFromStortingetExport(
  hearingId: string,
  hearing: StortingetHoring,
): HearingSearchMeta {
  const deadline = getHoringInnspillDeadline(hearing);
  return {
    id: hearingId,
    title: getHoringTitle(hearing),
    committee: hearing.komite?.navn?.trim() || null,
    deadline: deadline ? deadline.toISOString() : null,
    skriftligInnspillUrl: getHoringSkriftligInnspillUrl(hearing),
  };
}

export async function resolveHearingSearchMeta(hearingId: string): Promise<HearingSearchMeta | null> {
  try {
    const hearing = await fetchStortingetHoringById(hearingId);
    if (!hearing) return null;
    return hearingMetaFromStortingetExport(hearingId, hearing);
  } catch {
    return null;
  }
}

async function resolveRagClient(client?: ChatRagClient | null): Promise<ChatRagClient> {
  if (client) return client;
  try {
    const sessionClient = await getServerSupabase();
    if (sessionClient) return sessionClient;
  } catch {
    // fall through
  }
  return getAnonSupabase();
}

type HearingCandidate = Omit<HearingChunkHit, 'documentTitle' | 'documentKind' | 'sourceUrl'>;

/** Both RPCs return an explicit immutable chunk UUID and hearing/document identity.
 * No requested ID or guessed document can stand in for a missing returned field. */
function mapHearingCandidate(
  value: unknown,
  kind: RetrievalKind,
  expectedHearingId: string | null,
): HearingCandidate | null {
  const row = record(value);
  if (!row) return null;
  const chunkId = kind === 'hybrid' ? row.id : row.chunk_id;
  const aliasId = kind === 'hybrid' ? row.chunk_id : row.id;
  if (!uuid(chunkId) || (aliasId !== undefined && aliasId !== chunkId) ||
      !officialHearingId(row.hearing_id) || (expectedHearingId && row.hearing_id !== expectedHearingId) ||
      !uuid(row.hearing_document_id) || !nonemptyString(row.document_id) ||
      typeof row.chunk_index !== 'number' || !Number.isSafeInteger(row.chunk_index) || row.chunk_index < 0 ||
      typeof row.content !== 'string' ||
      (kind === 'hybrid' ? row.issue_id !== null : row.issue_id !== undefined && row.issue_id !== null)) return null;
  const content = normalizeChunkText(row.content);
  if (!content) return null;
  const rank = kind === 'hybrid' ? row.score_fused : row.rank;
  return {
    chunkId,
    hearingId: row.hearing_id,
    hearingDocumentId: row.hearing_document_id,
    documentId: row.document_id,
    chunkIndex: row.chunk_index,
    content,
    rank: typeof rank === 'number' && Number.isFinite(rank) ? rank : 0,
  };
}

function indexedRows(values: readonly unknown[], idKey: string) {
  const byId = new Map<string, ChunkRow>();
  const duplicateIds = new Set<string>();
  for (const value of values) {
    const row = record(value);
    if (!row) continue;
    const id = row[idKey];
    if (!uuid(id)) continue;
    if (byId.has(id)) duplicateIds.add(id);
    byId.set(id, row);
  }
  return { byId, duplicateIds };
}

/** Re-read the exact chunk and hearing-document rows using session visibility.
 * SQL joins by document UUID, but its independent hearing FK does not prove
 * that the joined document belongs to the same hearing. Reject stale/mismatched
 * bodies and document associations before attaching current source metadata. */
async function bindHearingCandidates(
  client: ChatRagClient,
  data: readonly unknown[],
  kind: RetrievalKind,
  expectedHearingId: string | null,
  limit: number,
): Promise<HearingChunkHit[]> {
  if (data.length > limit) return [];
  const idKey = kind === 'hybrid' ? 'id' : 'chunk_id';
  const { duplicateIds } = indexedRows(data, idKey);
  const candidates = data.flatMap(value => {
    const candidate = mapHearingCandidate(value, kind, expectedHearingId);
    return candidate && !duplicateIds.has(candidate.chunkId) ? [candidate] : [];
  }).slice(0, limit);
  if (!candidates.length) return [];

  // The source row has one unique position per hearing document.
  const positions = new Set<string>();
  const duplicatePositions = new Set<string>();
  for (const c of candidates) {
    const key = `${c.hearingDocumentId}:${c.chunkIndex}`;
    if (positions.has(key)) duplicatePositions.add(key);
    positions.add(key);
  }
  const ids = candidates.map(c => c.chunkId);
  const docIds = [...new Set(candidates.map(c => c.hearingDocumentId))];
  try {
    let chunkQuery = client.from('document_chunks')
      .select('id, issue_id, hearing_id, hearing_document_id, document_id, chunk_index, content, metadata')
      .in('id', ids)
      .is('issue_id', null);
    let documentQuery = client.from('hearing_documents')
      .select('id, hearing_id, title, kind, source_url')
      .in('id', docIds);
    if (expectedHearingId) {
      chunkQuery = chunkQuery.eq('hearing_id', expectedHearingId);
      documentQuery = documentQuery.eq('hearing_id', expectedHearingId);
    }
    const [chunkResponse, documentResponse] = await Promise.all([
      chunkQuery.limit(ids.length),
      documentQuery.limit(docIds.length),
    ]);
    if (chunkResponse.error || documentResponse.error ||
        !Array.isArray(chunkResponse.data) || !Array.isArray(documentResponse.data)) return [];
    const current = indexedRows(chunkResponse.data, 'id');
    const documents = indexedRows(documentResponse.data, 'id');
    return candidates.flatMap(candidate => {
      const row = current.byId.get(candidate.chunkId);
      const doc = documents.byId.get(candidate.hearingDocumentId);
      if (!row || !doc || current.duplicateIds.has(candidate.chunkId) ||
          documents.duplicateIds.has(candidate.hearingDocumentId) ||
          duplicatePositions.has(`${candidate.hearingDocumentId}:${candidate.chunkIndex}`) ||
          row.issue_id !== null || row.hearing_id !== candidate.hearingId ||
          row.hearing_document_id !== candidate.hearingDocumentId ||
          row.document_id !== candidate.documentId || row.chunk_index !== candidate.chunkIndex ||
          typeof row.content !== 'string' || normalizeChunkText(row.content) !== candidate.content ||
          doc.hearing_id !== candidate.hearingId) return [];
      const metadata = record(row.metadata);
      return [{
        ...candidate,
        documentTitle: sourceText(doc.title ?? metadata?.document_title),
        documentKind: sourceText(doc.kind ?? metadata?.document_kind),
        sourceUrl: safeSourceUrl(doc.source_url ?? (kind === 'lexical' ? metadata?.source_url : null)),
      }];
    });
  } catch {
    // Keep the established fallback; unverifiable chunks are not evidence.
    return [];
  }
}

function excerptHearingChunksForChat(chunks: HearingChunkHit[], query: string): HearingChunkHit[] {
  return applyChunkExcerptsForChat(chunks, query);
}

async function hearingHasIndexedChunks(
  supabase: ChatRagClient,
  hearingId: string,
): Promise<boolean | null> {
  try {
    const client = supabase as SupabaseClient;
    const { count, error } = await client
      .from('document_chunks')
      .select('id', { count: 'exact', head: true })
      .is('issue_id', null)
      .not('hearing_document_id', 'is', null)
      .eq('hearing_id', hearingId);
    if (error || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) return null;
    return count > 0;
  } catch {
    return null;
  }
}

type HearingSearchAttempt = {
  chunks: HearingChunkHit[];
  state: 'missing' | 'empty' | 'unavailable' | 'unverified' | 'matched';
};

function noHits(state: Exclude<HearingSearchAttempt['state'], 'matched'>): HearingSearchAttempt {
  return { chunks: [], state };
}

async function trySearchChunksHybrid(
  query: string,
  hearingId: string | null,
  limit: number,
  client: ChatRagClient,
  rpc: ChatRagClient | null,
): Promise<HearingSearchAttempt> {
  if (!hearingId || !rpc?.rpc) return noHits('missing');
  try {
    const { data, error } = await rpc.rpc('search_chunks_hybrid', {
      query_text: query,
      query_embedding: null,
      filter_issue_ids: null,
      filter_hearing_id: hearingId,
      filter_document_kinds: null,
      filter_sesjon: null,
      filter_komite: null,
      filter_ferdigbehandlet: null,
      filter_published_after: null,
      match_count: limit,
    });
    if (error) {
      if (isMissingHearingHybridRpcError(error)) return noHits('missing');
      warnHearingRpcError('search_chunks_hybrid', error);
      return noHits('unavailable');
    }
    if (!Array.isArray(data)) return noHits('unavailable');
    if (!data.length) return noHits('empty');
    const hits = await bindHearingCandidates(client, data, 'hybrid', hearingId, limit);
    const chunks = excerptHearingChunksForChat(hits, query);
    return chunks.length ? { chunks, state: 'matched' } : noHits('unverified');
  } catch {
    return noHits('unavailable');
  }
}

async function searchHearingChunksLexical(
  query: string,
  hearingId: string | null,
  limit: number,
  client: ChatRagClient,
  rpc: ChatRagClient | null,
): Promise<HearingSearchAttempt> {
  if (!rpc?.rpc) return noHits('missing');
  try {
    const { data, error } = await rpc.rpc('search_hearing_document_chunks_text', {
      p_query: query,
      p_hearing_id: hearingId,
      p_match_count: limit,
    });
    if (error) {
      return noHits(isMissingHearingDocumentSearchRpcError(error) ? 'missing' : 'unavailable');
    }
    if (!Array.isArray(data)) return noHits('unavailable');
    if (!data.length) return noHits('empty');
    const hits = await bindHearingCandidates(client, data, 'lexical', hearingId, limit);
    const chunks = excerptHearingChunksForChat(hits, query);
    return chunks.length ? { chunks, state: 'matched' } : noHits('unverified');
  } catch {
    return noHits('unavailable');
  }
}

export async function searchHearingDocuments(args: {
  query: string;
  hearingId?: string | null;
  client?: ChatRagClient | null;
  limit?: number;
}, deps: {
  rpcClient?: ChatRagClient | null;
  resolveMeta?: typeof resolveHearingSearchMeta;
} = {}): Promise<HearingDocumentSearchResult> {
  const query = args.query.trim();
  const hearingId = args.hearingId?.trim() || null;
  const limit = args.limit !== undefined && Number.isSafeInteger(args.limit) && args.limit > 0
    ? Math.min(args.limit, MAX_RETRIEVAL_CHUNKS) : MAX_CHUNKS;

  // An invalid explicit ID must not turn into a global search.
  if (hearingId && !officialHearingId(hearingId)) {
    return { hearing: null, chunks: [], documentsIndexed: null, note: 'Ugyldig hørings-ID.', guidance: null };
  }
  const hearing = hearingId ? await (deps.resolveMeta ?? resolveHearingSearchMeta)(hearingId) : null;

  if (query.length < 2) {
    return {
      hearing,
      chunks: [],
      documentsIndexed: null,
      note: 'Spørringen må ha minst to tegn.',
      guidance: null,
    };
  }

  const supabase = await resolveRagClient(args.client ?? null);
  const rpc = deps.rpcClient === undefined ? getChatRagRpcClient() : deps.rpcClient;
  const hybrid = await trySearchChunksHybrid(query, hearingId, limit, supabase, rpc);
  // Preserve lexical fallback both for unavailable hybrid search and when
  // the returned hybrid rows cannot be verified.
  const lexical = hybrid.chunks.length ? null :
    await searchHearingChunksLexical(query, hearingId, limit, supabase, rpc);
  const chunks = hybrid.chunks.length ? hybrid.chunks : lexical?.chunks ?? [];

  if (chunks.length > 0) {
    return {
      hearing,
      chunks,
      documentsIndexed: true,
      note: null,
      guidance: null,
    };
  }

  // A successful global search yielding no hits does not establish that the
  // corpus is indexed or unindexed; there is no scoped hearing to count.
  if (!hearingId && lexical?.state === 'empty') {
    return { hearing, chunks, documentsIndexed: null,
      note: 'Fant ingen dokumentutdrag som matcher søket.', guidance: null };
  }

  const verificationHeld = hybrid.state === 'unverified' ||
    lexical?.state === 'unverified' || lexical?.state === 'unavailable';
  const countStatus = hearingId ? await hearingHasIndexedChunks(supabase, hearingId) : null;
  // No verified hit and an invalid/stale RPC result are not proof the hearing
  // lacks documents. Even a zero count may disagree with the rejected rows;
  // report unknown rather than invent an index state. A failed count is unknown.
  const documentsIndexed = verificationHeld
    ? countStatus === true ? true : null
    : countStatus;
  const searchUnavailable = verificationHeld ||
    (lexical?.state === 'missing' && documentsIndexed !== false);
  const { note, guidance } = hearingSearchNoteForEmptyChunks({
    documentsIndexed,
    verificationHeld: searchUnavailable,
  });
  return { hearing, chunks, documentsIndexed, note, guidance };
}
