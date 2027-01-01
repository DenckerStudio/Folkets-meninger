import type { StortingetSakDetail } from '@/lib/stortinget';
import { parseSakDocuments } from '@/lib/stortinget-documents';
import { sharedSubstantiveTitleTerms, sourceAnchoredQuoteEvidence, sharesSubstantiveTitleAnchor } from '@/lib/search/topic-relevance-evidence';

const EXACT_ID = /^[1-9]\d{0,11}$/;
const PRIMARY_DOCUMENT = /^(?:dok8|prop|prp)-[a-z0-9][a-z0-9-]{1,100}$/i;
const MAX_PASSAGES = 160;
const MAX_PASSAGE_CHARS = 420;

export function exactOfficialCaseTitle(issueId: string, identity: unknown, rawTitle: unknown): string | null {
  if (!EXACT_ID.test(issueId) ||
      !((typeof identity === 'number' && Number.isSafeInteger(identity)) || typeof identity === 'string') ||
      String(identity) !== issueId || typeof rawTitle !== 'string') return null;
  const title = rawTitle.replace(/\s+/g, ' ').trim();
  return title && title.length <= 1200 && !/^sak\s*\d+$/i.test(title) ? title : null;
}

type PrimaryRef = { id: string; title: string; sourceUrl: string; canonicalUrl: string; kind: 'representantforslag' | 'lovforslag' };

function canonicalOfficialUrl(raw: unknown, exportId: string): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    if (url.protocol !== 'https:' || !['www.stortinget.no', 'stortinget.no'].includes(url.hostname) ||
        url.username || url.password || url.port || url.search || url.hash) return null;
    const path = url.pathname.replace(/\/+$/, '').toLowerCase();
    if (!path.startsWith('/no/saker-og-publikasjoner/publikasjoner/') || path.split('/').pop() !== exportId.toLowerCase()) {
      return null;
    }
    return `https://www.stortinget.no${path}/`;
  } catch {
    return null;
  }
}

/** Only exact, directly referenced proposal publications, never broad deliberation transcripts. */
export function officialPrimaryRefs(issueId: string, detail: StortingetSakDetail): PrimaryRef[] {
  if (!exactOfficialCaseTitle(issueId, detail.id, detail.tittel)) return [];
  let parsed: ReturnType<typeof parseSakDocuments>;
  try { parsed = parseSakDocuments(detail); } catch { return []; }
  const refs: PrimaryRef[] = [];
  for (const doc of parsed) {
    if (!doc.exportId || doc.id !== doc.exportId || !PRIMARY_DOCUMENT.test(doc.id) ||
        (doc.kind !== 'representantforslag' && doc.kind !== 'lovforslag')) continue;
    const canonicalUrl = canonicalOfficialUrl(doc.sourceUrl, doc.id);
    if (!canonicalUrl || !doc.sourceUrl) continue;
    refs.push({ id: doc.id, title: doc.title, sourceUrl: doc.sourceUrl, canonicalUrl, kind: doc.kind });
  }
  return refs.slice(0, 2);
}

export type OfficialSourcePassage = {
  documentId: string;
  documentTitle: string;
  sourceUrl: string;
  quote: string;
};
export type OfficialRelatedEvidence = {
  issueId: string;
  officialTitle: string;
  passages: OfficialSourcePassage[];
};

type DocumentRow = {
  issue_id?: unknown; document_id?: unknown; source_url?: unknown;
  ingest_status?: unknown; content_hash?: unknown; text_excerpt?: unknown;
};
type ChunkRow = {
  issue_id?: unknown; document_id?: unknown; content?: unknown; hearing_document_id?: unknown; metadata?: unknown;
};

function passagesFromText(raw: unknown): string[] {
  if (typeof raw !== 'string' || raw.length > 40_000) return [];
  const output: string[] = [];
  for (const segment of raw.split(/\n+|(?<=[.!?;])\s+/u)) {
    const normalized = segment.replace(/\s+/g, ' ').trim();
    if (!normalized) continue;
    if (normalized.length <= MAX_PASSAGE_CHARS) {
      output.push(normalized);
    } else {
      // Use overlapping contiguous excerpts from this same source segment, not joined distant terms.
      let start = 0;
      while (start < normalized.length && output.length < MAX_PASSAGES) {
        let end = Math.min(start + MAX_PASSAGE_CHARS, normalized.length);
        if (end < normalized.length) end = Math.max(start + 1, normalized.lastIndexOf(' ', end));
        const quote = normalized.slice(start, end).trim();
        if (quote) output.push(quote);
        if (end >= normalized.length) break;
        const next = normalized.lastIndexOf(' ', end - 100);
        start = Math.max(start + 1, next + 1);
      }
    }
    if (output.length >= MAX_PASSAGES) break;
  }
  return output.slice(0, MAX_PASSAGES);
}

export function bindOfficialSourcePassages(input: {
  issueId: string;
  refs: readonly PrimaryRef[];
  documents: readonly DocumentRow[];
  chunks: readonly ChunkRow[];
}): OfficialSourcePassage[] {
  const result: OfficialSourcePassage[] = [];
  const seen = new Set<string>();
  for (const ref of input.refs) {
    const rows = input.documents.filter(row => row.issue_id === input.issueId && row.document_id === ref.id);
    if (rows.length !== 1) continue;
    const row = rows[0];
    if (row.ingest_status !== 'ready' || canonicalOfficialUrl(row.source_url, ref.id) !== ref.canonicalUrl ||
        typeof row.content_hash !== 'string' || !/^[a-f0-9]{64}$/i.test(row.content_hash)) continue;
    const rawTexts: unknown[] = [row.text_excerpt];
    for (const chunk of input.chunks) {
      if (chunk.issue_id !== input.issueId || chunk.document_id !== ref.id || chunk.hearing_document_id !== null ||
          !chunk.metadata || typeof chunk.metadata !== 'object') continue;
      const meta = chunk.metadata as Record<string, unknown>;
      if (meta.issue_id !== input.issueId || meta.document_id !== ref.id || meta.document_kind !== ref.kind ||
          meta.content_hash !== row.content_hash || canonicalOfficialUrl(meta.source_url, ref.id) !== ref.canonicalUrl ||
          meta.hearing_id != null) continue;
      rawTexts.push(chunk.content);
    }
    for (const text of rawTexts) {
      for (const quote of passagesFromText(text)) {
        const key = `${ref.id}:${quote}`;
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ documentId: ref.id, documentTitle: ref.title, sourceUrl: ref.sourceUrl, quote });
        if (result.length >= MAX_PASSAGES) return result;
      }
    }
  }
  return result;
}

export type RelatedSourceMatch = {
  terms: string[];
  passage: OfficialSourcePassage | null;
  /** Matching contiguous program-text excerpt, not an AI explanation. */
  programQuote?: string;
};

/** A retrieved/suggested case is never accepted by ID, model score, party or genre alone. */
export function officialRelatedCaseMatch(context: OfficialRelatedEvidence, candidateOfficialTitle: string): RelatedSourceMatch | null {
  const titleTerms = sharedSubstantiveTitleTerms(context.officialTitle, candidateOfficialTitle);
  if (titleTerms.length >= 2) return { terms: titleTerms, passage: null };
  for (const passage of context.passages) {
    const terms = sharedSubstantiveTitleTerms(candidateOfficialTitle, passage.quote);
    if (terms.length >= 2) return { terms, passage };
  }
  return null;
}

/** Program suggestions need actual program wording, with an official title anchor and one
 * additional matching substantive word in a case-bound passage if titles alone are insufficient. */
export function officialPartyPromiseMatch(context: OfficialRelatedEvidence, promiseText: string): RelatedSourceMatch | null {
  // Treat one contiguous program passage as evidence, never combine distant parts
  // of a potentially long program extraction. Bound work and display the matching excerpt.
  for (const quote of passagesFromText(promiseText).slice(0, 24)) {
    const terms = sharedSubstantiveTitleTerms(context.officialTitle, quote);
    if (terms.length >= 2) return { terms, passage: null, programQuote: quote };
    if (!sharesSubstantiveTitleAnchor(context.officialTitle, quote)) continue;
    for (const passage of context.passages) {
      const matched = sourceAnchoredQuoteEvidence({
        title: context.officialTitle, excerpt: passage.quote, quote,
      });
      if (matched.length >= 2) return { terms: matched, passage, programQuote: quote };
    }
  }
  return null;
}
