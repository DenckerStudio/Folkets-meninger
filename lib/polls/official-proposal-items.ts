/**
 * Review-only extraction of explicit requests from a verified Document 8 S source.
 * No poll question, approval, inferred argument, model call, database or I/O.
 */
import { draftEvidenceSha256 } from './draft-evidence-contract';
import type { fetchOfficialProposalCandidate } from './official-proposal-candidate';

type OfficialCandidate = Extract<Awaited<ReturnType<typeof fetchOfficialProposalCandidate>>, { ok: true }>;
const HOST = 'https://data.stortinget.no/eksport/';
const CASE_ID = /^[1-9]\d{0,11}$/u;
const SESSION = /^(20\d{2})-(20\d{2})$/u;
const EXPORT = /^dok8-\d{6}-(\d{1,4})s$/u;
const HASH = /^[a-f0-9]{64}$/u;
const INTRO = 'På denne bakgrunn fremmes følgende forslag:';
const REQUEST = /^Stortinget ber regjeringen,?\s+\S/u;
const FOOTER_DATE = /^(?:[1-9]|[12]\d|3[01])\. (?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember) 20\d{2}$/u;
const NAME_TOKEN = /^(?:\p{Lu}[\p{L}\p{M}.'’\-]{0,40}|de|van|von|af|av|la|le|da|di|du)$/u;
function signatureLike(line: string): boolean {
  const words = line.split(' ');
  return line.length <= 100 && words.length >= 2 && words.length <= 8 &&
    /^\p{Lu}/u.test(words[0]!) && words.every(word => NAME_TOKEN.test(word));
}
const MAX_ITEMS = 24;
const MAX_QUOTE = 2400;

type HoldCode = 'INVALID_SOURCE' | 'EXPIRED_SOURCE' | 'CASE_NOT_ACTIVE' |
  'UNSUPPORTED_DOCUMENT_KIND' | 'AMBIGUOUS_PROPOSAL_BOUNDARY' |
  'UNSUPPORTED_PROPOSAL_FORMAT' | 'DUPLICATE_REQUEST';
type Hold = { ok: false; code: HoldCode; reviewRequired: true; canPublish: false };
const hold = (code: HoldCode): Hold => ({ ok: false, code, reviewRequired: true, canPublish: false });

type CandidateItem = {
  /** Deterministic identity, bound to this exact source snapshot and exact quote. */
  id: string;
  quote: string;
  quoteSha256: string;
  startUtf16: number;
  endUtf16: number;
  /** One textual request may still contain several distinct policy choices. */
  atomicity: 'requires_editor_review';
};

export type OfficialProposalItems = {
  ok: true;
  reviewRequired: true;
  canPublish: false;
  sourceRole: 'proposer_requests_only';
  issueId: string;
  exportId: string;
  sourceTitle: string;
  sourceUrl: string;
  sourceSha256: string;
  caseScopeSha256: string;
  retrievedAt: string;
  validUntil: string;
  documentDate: string | null;
  publishedAt: null;
  items: CandidateItem[];
  verifyBeforeDraft: readonly ['measure_atomicity', 'current_law_and_status', 'affected_groups_and_practical_effects', 'costs_and_uncertainty', 'independent_for_and_against_sources'];
};

/**
 * Source membership is established upstream by the official adapter; this
 * second boundary validates identity/hash and freshness, and only slices known
 * explicit request paragraphs. Unsupported legal-text structure is held. The
 * footer date is solely a text boundary, not evidence of publication date.
 */
export function extractOfficialProposalItems(source: OfficialCandidate, now = new Date()): OfficialProposalItems | Hold {
  const session = SESSION.exec(source.session);
  if (source.ok !== true || source.reviewRequired !== true || !CASE_ID.test(source.issueId) ||
      !session || Number(session[2]) !== Number(session[1]) + 1 ||
      !source.exportId.startsWith('dok8-' + session[1] + session[2].slice(2) + '-') ||
      source.caseUrl !== HOST + 'sak?sakid=' + source.issueId + '&format=json' ||
      source.indexUrl !== HOST + 'publikasjoner?publikasjontype=dok8&sesjonid=' + source.session + '&format=json' ||
      source.documentUrl !== HOST + 'publikasjon?publikasjonid=' + source.exportId + '&format=html' ||
      !HASH.test(source.sha256) || !HASH.test(source.caseScopeSha256) ||
      typeof source.canonicalText !== 'string' || source.canonicalText.length < 100 || source.canonicalText.length > 250_000 ||
      draftEvidenceSha256(source.canonicalText) !== source.sha256 || source.publishedAt !== null)
    return hold('INVALID_SOURCE');
  const time = now.getTime(), retrieved = Date.parse(source.retrievedAt), until = Date.parse(source.validUntil);
  if (![time, retrieved, until].every(Number.isFinite) || retrieved > time || until <= time || until > retrieved + 24 * 3600 * 1000)
    return hold('EXPIRED_SOURCE');
  // All decision/path status remains provisional. Never create an active-case
  // candidate from a completed case or unknown official status.
  if (source.caseFinalTreatment !== false || ![2, 3].includes(source.rawCaseStatus)) return hold('CASE_NOT_ACTIVE');
  const exportMatch = EXPORT.exec(source.exportId);
  if (!exportMatch || Number(exportMatch[1]) < 1 ||
    source.title !== 'Dokument 8:' + Number(exportMatch[1]) + ' S (' + source.session + ')')
    return hold('UNSUPPORTED_DOCUMENT_KIND');
  const lines = source.canonicalText.split('\n');
  const headings = lines.flatMap((line, index) => line === 'Forslag' ? [index] : []);
  if (headings.length !== 1) return hold('AMBIGUOUS_PROPOSAL_BOUNDARY');
  const heading = headings[0]!;
  let start = heading + 1;
  if (lines[start] === INTRO) start++;
  else if (lines[start] === 'På denne bakgrunn fremmes følgende' && lines[start + 1] === 'forslag:') start += 2;
  else return hold('UNSUPPORTED_PROPOSAL_FORMAT');
  const footer = lines.findIndex((line, index) => index >= start && FOOTER_DATE.test(line));
  if (footer <= start || footer - start > MAX_ITEMS) return hold('AMBIGUOUS_PROPOSAL_BOUNDARY');
  const signatures = lines.slice(footer + 1);
  if (signatures.length < 1 || signatures.length > 20 || !signatures.every(signatureLike))
    return hold('AMBIGUOUS_PROPOSAL_BOUNDARY');
  // Only complete, recognized request paragraphs. A line continuation, unknown
  // subtype or legislative amendment causes the whole extraction to abstain.
  const selected = lines.slice(start, footer);
  if (selected.some(line => !REQUEST.test(line) || line.length > MAX_QUOTE ||
      !line.endsWith('.') || /[\u0000-\u001F\u007F]/u.test(line))) return hold('UNSUPPORTED_PROPOSAL_FORMAT');
  let cursor = lines.slice(0, start).reduce((sum, line) => sum + line.length + 1, 0);
  const seen = new Set<string>();
  const items: CandidateItem[] = [];
  for (const quote of selected) {
    const sha = draftEvidenceSha256(quote);
    if (seen.has(sha)) return hold('DUPLICATE_REQUEST');
    seen.add(sha);
    const end = cursor + quote.length;
    if (source.canonicalText.slice(cursor, end) !== quote) return hold('INVALID_SOURCE');
    items.push({ id: source.exportId + ':' + source.sha256 + ':' + sha,
      quote, quoteSha256: sha, startUtf16: cursor, endUtf16: end,
      atomicity: 'requires_editor_review' });
    cursor = end + 1;
  }
  return { ok: true, reviewRequired: true, canPublish: false, sourceRole: 'proposer_requests_only',
    issueId: source.issueId, exportId: source.exportId, sourceTitle: source.title,
    sourceUrl: source.documentUrl, sourceSha256: source.sha256, caseScopeSha256: source.caseScopeSha256,
    retrievedAt: source.retrievedAt, validUntil: source.validUntil, documentDate: source.documentDate, publishedAt: null,
    items, verifyBeforeDraft: ['measure_atomicity', 'current_law_and_status', 'affected_groups_and_practical_effects',
      'costs_and_uncertainty', 'independent_for_and_against_sources'] };
}
