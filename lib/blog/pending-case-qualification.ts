import {
  coverageBucket, emptyCoverage, OFFICIAL_CASE_LOOKBACK_DAYS,
  type LinkedBlogCoverageRow, type OfficialCaseRow,
} from '@/lib/admin/editorial-insight/official-candidates';
import { decodePayloadRelatedEntityIds } from '@/lib/cms/payload-related-ids';
import { getStortingetSakUrl } from '@/lib/stortinget-horinger';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { parseSakDocuments, type SakDocumentRef } from '@/lib/stortinget-documents';
import {
  extractDocumentReferenceTokens, documentReferencesCanonicallyEqual, parseCanonicalDocumentRef,
  isIncompleteCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import { officialSourceUrl, type PendingPrimaryDocument } from './pending-case-source-reader';

const DAY_MS = 86_400_000;
const MAX_EVIDENCE_CHARS = 8_000;

export type PendingCaseEvidenceDeps = {
  getCase: (id: string) => Promise<OfficialCaseRow | null>;
  getOfficialCase: (id: string) => Promise<StortingetSakDetail | null>;
  getOfficialDocument: (doc: SakDocumentRef) => Promise<PendingPrimaryDocument | null>;
  getCoverage: () => Promise<LinkedBlogCoverageRow[] | null>;
};

export function parsePendingCaseEvidenceRequest(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  return Object.keys(input).length === 1 && typeof input.caseId === 'string' &&
    /^\d{1,12}$/.test(input.caseId) ? input.caseId : null;
}

function failure(status: 404 | 409 | 502 | 503, reason: string) {
  return { ok: false as const, status, reason, autoGenerate: false as const };
}

function normalizeText(text: string) {
  return text.normalize('NFKC').toLocaleLowerCase('nb-NO').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function containsRef(text: string, reference: string): boolean {
  const alias = text.replace(/\bRepresentantforslag\s+(\d+\s*[A-ZÅÆØ]{1,2}\s*\()/giu, 'Dokument 8:$1');
  return extractDocumentReferenceTokens(alias).some(token => documentReferencesCanonicallyEqual(token, reference));
}

/** Require same exact document reference and subject on the fetched document, not just a URL. */
function samePrimaryDocument(text: string, reference: string, caseTitle: string): boolean {
  const head = text.slice(0, 5_000);
  if (text.length < 300 || !containsRef(head, reference)) return false;
  const normalizedTitle = normalizeText(caseTitle);
  const normalizedHead = normalizeText(head);
  if (normalizedTitle.length < 20) return false;
  if (normalizedHead.includes(normalizedTitle)) return true;
  // Stortinget may put proposal authors in the title but separately in the original document.
  // Require the entire substantive title (not a few matching names or terms).
  const subject = normalizedTitle.match(/^representantforslag .*?\bom (.+)$/)?.[1];
  return Boolean(subject && subject.length >= 20 && normalizedHead.includes(subject));
}

function isVerifiedPublicationPath(raw: string, doc: SakDocumentRef): boolean {
  const url = officialSourceUrl(raw);
  if (!url) return false;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.toLowerCase();
  if (host === 'data.stortinget.no') {
    return path === '/eksport/publikasjon' && Boolean(doc.exportId) &&
      url.searchParams.get('publikasjonid')?.toLowerCase() === doc.exportId?.toLowerCase();
  }
  if (host === 'regjeringen.no') {
    return /^\/id\/prp[0-9a-z]+\/?$/i.test(path) ||
      /^\/no\/dokumenter\/[^/]+\/id\d+\/?$/.test(path);
  }
  if (host === 'stortinget.no') {
    return /^\/no\/saker-og-publikasjoner\/publikasjoner\/[^/]+\/[^/]+\/[^/]+\/?$/.test(path);
  }
  return false;
}

function citationKey(raw: string): string | null {
  const url = officialSourceUrl(raw, true);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.toLowerCase().replace(/\/$/, '');
  if (/\/sak$/i.test(path) && host === 'stortinget.no') {
    const id = url.searchParams.get('p');
    return id && /^\d{1,12}$/.test(id) ? `stortinget.no:case:${id}` : null;
  }
  if (host === 'data.stortinget.no' && path === '/eksport/sak') {
    const id = url.searchParams.get('sakid');
    return id && /^\d{1,12}$/.test(id) ? `stortinget.no:case:${id}` : null;
  }
  if (host === 'data.stortinget.no' && path === '/eksport/publikasjon') {
    const publication = url.searchParams.get('publikasjonid');
    return publication ? `data.stortinget.no:publication:${publication.toLowerCase()}` : null;
  }
  // Query parameters such as ch=2 are sections of the same official document.
  return path && path !== '/' ? `${host}${path}` : null;
}

function classifyCoverage(posts: readonly LinkedBlogCoverageRow[], args: {
  id: string; eventKey: string; reference: string; title: string; sourceUrls: string[]; now: number;
}) {
  const coverage = emptyCoverage();
  const matchKinds = { linkedCase: 0, exactEvent: 0, officialCitation: 0, reference: 0, exactTitle: 0 };
  const sourceKeys = new Set(args.sourceUrls.map(citationKey).filter(Boolean));
  const wantedTitle = normalizeText(args.title);

  for (const post of posts) {
    const linkedCase = decodePayloadRelatedEntityIds(post.relatedSakIds).includes(args.id);
    const exactEvent = post.sourceEvent === args.eventKey || post.sourceEvent === `sak:${args.id}`;
    const officialCitation = (post.sources ?? []).some(source => {
      const key = citationKey(source.url);
      return key !== null && sourceKeys.has(key);
    });
    const reference = containsRef(post.title ?? '', args.reference) ||
      (post.sources ?? []).some(source => containsRef(source.label, args.reference));
    const exactTitle = Boolean(post.title && normalizeText(post.title) === wantedTitle);
    const matches = { linkedCase, exactEvent, officialCitation, reference, exactTitle };
    if (!Object.values(matches).some(Boolean)) continue;
    for (const name of Object.keys(matches) as (keyof typeof matches)[]) {
      if (matches[name]) matchKinds[name] += 1;
    }
    coverage[coverageBucket(post, args.now)] += 1;
  }

  const nextAction = coverage.unknown ? 'verify_coverage'
    : coverage.recentPublished ? 'already_recently_covered'
      : coverage.pending ? 'review_existing'
        : coverage.rejected ? 'hold_rejected'
          : coverage.expired ? 'recover_existing'
            : coverage.olderPublished ? 'assess_update'
              : 'editorial_fact_check';

  return { coverage, matchKinds, nextAction };
}

/** Read-only source qualification for a single recent, still-pending official case. */
export async function qualifyPendingCase(id: string, deps: PendingCaseEvidenceDeps, now = new Date()) {
  if (!/^\d{1,12}$/.test(id)) return failure(404, 'case_not_found');
  let cached: OfficialCaseRow | null;
  try {
    cached = await deps.getCase(id);
  } catch {
    return failure(503, 'case_cache_unavailable');
  }
  if (!cached || cached.id !== id || cached.status !== 'pending' || !cached.sak_kind?.trim()) {
    return failure(404, 'pending_case_not_found');
  }
  const cachedDate = Date.parse(cached.last_updated_at ?? '');
  if (!Number.isFinite(cachedDate) || cachedDate > now.getTime() ||
      cachedDate < now.getTime() - OFFICIAL_CASE_LOOKBACK_DAYS * DAY_MS) {
    return failure(409, 'case_not_recent');
  }

  let detail: StortingetSakDetail | null;
  try {
    detail = await deps.getOfficialCase(id);
  } catch {
    return failure(502, 'official_case_unavailable');
  }
  if (!detail) return failure(502, 'official_case_unavailable');
  // The generic UI defaults unknown status to pending; this evidence gate must not.
  if (String(detail.id) !== id || detail.ferdigbehandlet !== false || ![2, 3].includes(detail.status ?? -1) ||
      Boolean(detail.kortvedtak?.trim() || detail.vedtakstekst?.trim())) {
    return failure(409, 'official_pending_status_not_confirmed');
  }
  const title = detail.tittel?.trim();
  const reference = detail.henvisning?.trim();
  const parsedRef = reference ? parseCanonicalDocumentRef(reference) : null;
  if (!title || !reference || !parsedRef || isIncompleteCanonicalDocumentRef(parsedRef) ||
      !['prop', 'dokument_8'].includes(parsedRef.kind)) {
    return failure(409, 'primary_reference_not_confirmed');
  }
  const docs = parseSakDocuments(detail).filter(doc =>
    (doc.kind === 'lovforslag' || doc.kind === 'representantforslag') &&
    documentReferencesCanonicallyEqual(doc.title, reference),
  );
  if (docs.length !== 1) return failure(409, 'primary_document_not_unique');

  let primary: PendingPrimaryDocument | null;
  try {
    primary = await deps.getOfficialDocument(docs[0]);
  } catch {
    return failure(502, 'primary_document_unavailable');
  }
  if (!primary) return failure(502, 'primary_document_unavailable');
  if (!isVerifiedPublicationPath(primary.url, docs[0]) ||
      !isVerifiedPublicationPath(primary.fetchedUrl, docs[0]) ||
      !samePrimaryDocument(primary.text, reference, title)) {
    return failure(409, 'primary_document_identity_not_confirmed');
  }

  let posts: LinkedBlogCoverageRow[] | null;
  try {
    posts = await deps.getCoverage();
  } catch {
    return failure(503, 'cms_coverage_unavailable');
  }
  if (!posts) return failure(503, 'cms_coverage_unavailable');
  const eventKey = `sak-forklart:${id}`;
  const officialUrl = getStortingetSakUrl(id);
  const assessed = classifyCoverage(posts, {
    id, eventKey, reference, title, sourceUrls: [officialUrl, primary.url, primary.fetchedUrl,
      ...(docs[0].sourceUrl ? [docs[0].sourceUrl] : [])], now: now.getTime(),
  });
  return {
    ok: true as const,
    mode: 'editorial_discovery_only' as const,
    autoGenerate: false as const,
    candidateEventKey: eventKey,
    case: { id, title, sourceState: 'pending' as const, reference, officialUrl,
      registeredUpdateDate: new Date(cachedDate).toISOString(), verifiedAt: now.toISOString() },
    primarySource: {
      url: primary.url, fetchedUrl: primary.fetchedUrl, documentKind: docs[0].kind, reference,
      excerpt: primary.text.slice(0, MAX_EVIDENCE_CHARS),
      excerptTruncated: primary.text.length > MAX_EVIDENCE_CHARS,
    },
    lifecycle: assessed.coverage,
    matchedBy: assessed.matchKinds,
    nextAction: assessed.nextAction,
    // No linked match does not prove thematic novelty. Existing n8n caps/locks are untouched.
    thematicCoverage: 'requires_editorial_review' as const,
    generationRequires: ['editorial_review', 'existing_daily_caps', 'existing_event_and_same_case_locks', 'repeat_current_cms_check'] as const,
  };
}
