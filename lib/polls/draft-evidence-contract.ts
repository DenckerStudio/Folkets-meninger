/**
 * Review-only future poll draft evidence contract, NOT integrated with publication,
 * generation, voting, storage, an AI model, or network calls. Candidate draft is
 * untrusted; verifiedSources must come from a future trusted read-only source adapter.
 * Semantic relevance, factual entailment and neutrality still require human review.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const POLL_DRAFT_EVIDENCE_VERSION = 'poll-draft-evidence-v1' as const;
const MAX_SOURCE_VERIFICATION_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const issueId = z.string().regex(/^[1-9]\d{0,11}$/);
const refId = z.string().regex(/^[a-z0-9][a-z0-9:_-]{0,79}$/);
const sha = z.string().regex(/^[a-f0-9]{64}$/);
const instant = z.string().refine(value => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
});
const text = (min: number, max: number) => z.string().min(min).max(max)
  .refine(value => value.trim() === value && value.length >= min);

function safeCanonicalHttps(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
        url.href !== raw || /\s/u.test(raw) || !url.hostname.includes('.') ||
        /^\d{1,3}(?:\.\d{1,3}){3}$/u.test(url.hostname) ||
        /(?:^|\.)(?:localhost|local|internal|invalid)$/iu.test(url.hostname) ||
        url.hostname.includes(':')) return null;
    return url;
  } catch {
    return null;
  }
}
const https = text(10, 2_048).refine(value => safeCanonicalHttps(value) !== null);
const officialStatus = ['case', 'current_rule', 'proposal', 'committee_recommendation', 'adopted', 'rejected', 'question', 'response'] as const;
const status = z.enum([...officialStatus, 'reported']);
type Status = z.infer<typeof status>;
const statusLabel: Record<Status, string> = {
  case: 'Sakens omfang',
  current_rule: 'Gjeldende regel',
  proposal: 'Forslag',
  committee_recommendation: 'Komitéinnstilling',
  adopted: 'Vedtak',
  rejected: 'Avvist forslag',
  question: 'Stilt spørsmål',
  response: 'Svar på spørsmål',
  reported: 'Medieomtale',
};

const detachedCitation = /\[\s*\d+(?:\s*[-–,;]\s*\d+)*\s*\]|https?:\/\//iu;

const sourceSchema = z.object({
  id: refId,
  issueId,
  kind: z.enum(['official_case', 'official_document', 'official_statement', 'media_report']),
  sourceIdentity: text(1, 160),
  title: text(2, 150).refine(value => !detachedCitation.test(value)),
  publisher: text(2, 80).refine(value => !detachedCitation.test(value)),
  url: https,
  status,
  // Official case exports do not expose a publication timestamp. Never invent one.
  publishedAt: instant.nullable(),
  retrievedAt: instant,
  verifiedAt: instant,
  validUntil: instant,
  canonicalText: z.string().min(12).max(250_000),
  sha256: sha,
  // Must be asserted by the trusted adapter, never copied from generation output.
  verification: z.literal('verified'),
  relation: z.literal('exact_case_verified'),
}).strict();
const evidenceSchema = z.object({
  sourceId: refId,
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  quote: z.string().min(8).max(1_500),
  locator: text(1, 200),
}).strict();

const statement = (min: number, max: number) => text(min, max)
  .refine(value => !detachedCitation.test(value) && !/[\r\n]/u.test(value));

const claimSchema = z.object({
  id: refId,
  kind: z.enum(['official_fact', 'media_report']),
  role: z.enum(['scope', 'context', 'for', 'against']),
  status,
  text: statement(12, 400),
  evidence: z.array(evidenceSchema).min(1).max(4),
}).strict();
const draftSchema = z.object({
  schemaVersion: z.literal(POLL_DRAFT_EVIDENCE_VERSION),
  track: z.literal('stortinget'),
  issueId,
  title: statement(12, 180).refine(value => value.endsWith('?')),
  titleEvidence: z.array(evidenceSchema).min(1).max(3),
  claims: z.array(claimSchema).min(3).max(8),
  neutralSummary: text(12, 6_000),
  sourceUrls: z.array(z.object({ label: text(2, 150), url: https }).strict()).min(1).max(12),
}).strict();

const reviewSchema = z.object({
  reviewerUserId: z.string().uuid(),
  reviewedAt: instant,
  expectedDigest: sha,
  checks: z.object({
    exactCaseAndEverySourceVerified: z.literal(true),
    everyClaimEntailedByQuotedEvidence: z.literal(true),
    everyClaimRelevantToQuestion: z.literal(true),
    datesStatusAndAttributionAccurate: z.literal(true),
    neutralClearQuestion: z.literal(true),
    sufficientBalancedCoverageWithoutInvention: z.literal(true),
    canonicalSourceListComplete: z.literal(true),
    plainLanguageAndNoDetachedCitations: z.literal(true),
  }).strict(),
}).strict();

export type DraftEvidenceSource = z.infer<typeof sourceSchema>;
export type DraftEvidenceClaim = z.infer<typeof claimSchema>;
export type DraftEvidenceCandidate = z.infer<typeof draftSchema>;
export type DraftEvidenceReview = z.infer<typeof reviewSchema>;
type Evidence = z.infer<typeof evidenceSchema>;
type PublicSource = DraftEvidenceCandidate['sourceUrls'][number];

export type DraftEvidenceError =
  | 'INVALID_SCHEMA' | 'INVALID_CLOCK' | 'DUPLICATE_SOURCE' | 'DUPLICATE_CLAIM'
  | 'CASE_MISMATCH' | 'SOURCE_IDENTITY_INVALID' | 'SOURCE_HASH_INVALID'
  | 'SOURCE_UNVERIFIED_OR_EXPIRED' | 'EVIDENCE_INVALID' | 'SOURCE_STATUS_OR_KIND_MISMATCH'
  | 'INSUFFICIENT_SCOPE_OR_COVERAGE' | 'CANONICAL_SUMMARY_MISMATCH'
  | 'CANONICAL_SOURCE_LIST_MISMATCH' | 'UNUSED_SOURCE' | 'REVIEW_INVALID'
  | 'REVIEW_DIGEST_MISMATCH';
type Failure = { ok: false; code: DraftEvidenceError };
const failure = (code: DraftEvidenceError): Failure => ({ ok: false, code });

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map(key => JSON.stringify(key) + ':' + canonical(record[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function draftEvidenceSha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

const officialHosts = new Set([
  'stortinget.no', 'www.stortinget.no', 'data.stortinget.no',
  'regjeringen.no', 'www.regjeringen.no', 'nav.no', 'www.nav.no',
  'skatteetaten.no', 'www.skatteetaten.no', 'lovdata.no', 'www.lovdata.no',
]);

function validSourceIdentity(source: DraftEvidenceSource): boolean {
  const url = safeCanonicalHttps(source.url);
  if (!url) return false;
  if (source.kind === 'media_report') return source.status === 'reported' && !officialHosts.has(url.hostname);
  if (!officialHosts.has(url.hostname) || source.status === 'reported') return false;
  if (source.kind !== 'official_case') return source.status !== 'case';
  if (source.status !== 'case' || source.sourceIdentity !== source.issueId) return false;
  const keys = [...url.searchParams.keys()];
  if (url.hostname === 'www.stortinget.no' || url.hostname === 'stortinget.no') {
    return url.pathname.toLowerCase() === '/no/saker-og-publikasjoner/saker/sak/' &&
      keys.length === 1 && url.searchParams.get('p') === source.issueId;
  }
  return url.hostname === 'data.stortinget.no' && url.pathname === '/eksport/sak' &&
    keys.every(key => key === 'sakid' || key === 'format') &&
    url.searchParams.getAll('sakid').length === 1 && url.searchParams.get('sakid') === source.issueId &&
    url.searchParams.getAll('format').length <= 1;
}

function validSourceDates(source: DraftEvidenceSource, nowMs: number): boolean {
  const published = source.publishedAt === null ? null : Date.parse(source.publishedAt);
  const retrieved = Date.parse(source.retrievedAt);
  const verified = Date.parse(source.verifiedAt), until = Date.parse(source.validUntil);
  return (published === null ? source.kind === 'official_case' : published <= retrieved) &&
    retrieved <= verified && verified <= nowMs &&
    nowMs < until && nowMs - verified < MAX_SOURCE_VERIFICATION_AGE_MS &&
    until > verified;
}

function verifyEvidence(evidence: Evidence, sources: Map<string, DraftEvidenceSource>): DraftEvidenceSource | null {
  const source = sources.get(evidence.sourceId);
  if (!source || evidence.end <= evidence.start || evidence.end > source.canonicalText.length) return null;
  return source.canonicalText.slice(evidence.start, evidence.end) === evidence.quote ? source : null;
}

/** Deterministic display from structured claims, never freeform concatenation. */
export function renderDraftEvidenceSummary(
  claims: readonly DraftEvidenceClaim[],
  sources: ReadonlyMap<string, DraftEvidenceSource>,
): string {
  return claims.map(claim => {
    const refs = [...new Set(claim.evidence.map(evidence => evidence.sourceId))].map(id => {
      const source = sources.get(id);
      if (!source) throw new Error('Missing evidence source');
      const dateLabel = source.publishedAt === null
        ? `hentet ${source.retrievedAt.slice(0, 10)} (publiseringsdato ikke oppgitt)`
        : source.publishedAt.slice(0, 10);
      return `${source.publisher}, ${source.title}, ${dateLabel}`;
    });
    const role = claim.role === 'for' ? 'Argument for – ' : claim.role === 'against' ? 'Argument mot – ' : '';
    return `${role}${statusLabel[claim.status]}: ${claim.text} (Kilde: ${refs.join('; ')}).`;
  }).join('\n\n');
}

export type QualifiedDraftEvidence = {
  ok: true;
  digest: string;
  /** Earliest source expiration or freshness deadline; review/publish must re-evaluate. */
  validUntil: string;
};

export function qualifyPollDraftEvidence(
  candidate: unknown,
  verifiedSources: unknown,
  now: Date,
): QualifiedDraftEvidence | Failure {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return failure('INVALID_CLOCK');
  const parsedDraft = draftSchema.safeParse(candidate);
  const parsedSources = z.array(sourceSchema).min(1).max(12).safeParse(verifiedSources);
  if (!parsedDraft.success || !parsedSources.success) return failure('INVALID_SCHEMA');
  const draft = parsedDraft.data;
  const sources = new Map<string, DraftEvidenceSource>();
  const urls = new Set<string>();
  const identities = new Set<string>();
  for (const source of parsedSources.data) {
    const identity = `${source.kind}:${source.sourceIdentity}`;
    if (sources.has(source.id) || urls.has(source.url) || identities.has(identity)) return failure('DUPLICATE_SOURCE');
    if (source.issueId !== draft.issueId) return failure('CASE_MISMATCH');
    if (!validSourceIdentity(source)) return failure('SOURCE_IDENTITY_INVALID');
    if (draftEvidenceSha256(source.canonicalText) !== source.sha256) return failure('SOURCE_HASH_INVALID');
    if (!validSourceDates(source, nowMs)) return failure('SOURCE_UNVERIFIED_OR_EXPIRED');
    sources.set(source.id, source);
    urls.add(source.url);
    identities.add(identity);
  }

  const used = new Map<string, PublicSource>();
  const include = (source: DraftEvidenceSource) => {
    used.set(source.id, { label: source.title, url: source.url });
  };
  for (const evidence of draft.titleEvidence) {
    const source = verifyEvidence(evidence, sources);
    if (!source || source.kind !== 'official_case') return failure('EVIDENCE_INVALID');
    include(source);
  }

  const claimIds = new Set<string>();
  const claimTexts = new Set<string>();
  const roles = new Set<DraftEvidenceClaim['role']>();
  for (const claim of draft.claims) {
    const textKey = claim.text.toLocaleLowerCase('nb-NO').replace(/\s+/gu, ' ');
    if (claimIds.has(claim.id) || claimTexts.has(textKey)) return failure('DUPLICATE_CLAIM');
    claimIds.add(claim.id);
    claimTexts.add(textKey);
    let scopeCase = false;
    for (const evidence of claim.evidence) {
      const source = verifyEvidence(evidence, sources);
      if (!source) return failure('EVIDENCE_INVALID');
      if (source.status !== claim.status || (claim.kind === 'official_fact') !== (source.kind !== 'media_report')) {
        return failure('SOURCE_STATUS_OR_KIND_MISMATCH');
      }
      if (source.kind === 'official_case') {
        // A case title and metadata establish scope, not a substantive argument.
        if (claim.role === 'for' || claim.role === 'against') return failure('INSUFFICIENT_SCOPE_OR_COVERAGE');
        scopeCase = true;
      }
      include(source);
    }
    if (claim.role === 'scope' && (claim.kind !== 'official_fact' || !scopeCase)) {
      return failure('INSUFFICIENT_SCOPE_OR_COVERAGE');
    }
    roles.add(claim.role);
  }
  if (!roles.has('scope') || !roles.has('for') || !roles.has('against')) {
    return failure('INSUFFICIENT_SCOPE_OR_COVERAGE');
  }
  if (sources.size !== used.size) return failure('UNUSED_SOURCE');
  if (draft.neutralSummary !== renderDraftEvidenceSummary(draft.claims, sources)) {
    return failure('CANONICAL_SUMMARY_MISMATCH');
  }
  if (canonical(draft.sourceUrls) !== canonical([...used.values()])) {
    return failure('CANONICAL_SOURCE_LIST_MISMATCH');
  }

  const orderedSources = [...sources.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const deadline = Math.min(...orderedSources.map(source =>
    Math.min(Date.parse(source.validUntil), Date.parse(source.verifiedAt) + MAX_SOURCE_VERIFICATION_AGE_MS)));
  return {
    ok: true,
    digest: draftEvidenceSha256(canonical({ draft, sources: orderedSources })),
    validUntil: new Date(deadline).toISOString(),
  };
}

/** A reviewer must separately attest semantic checks; this is not automatic proof.
 * Integration must bind reviewerUserId to the authenticated editor, store immutable
 * digest + attestation, and transactionally requalify immediately before publish.
 */
export function reviewPollDraftEvidence(
  candidate: unknown,
  verifiedSources: unknown,
  review: unknown,
  now: Date,
): (QualifiedDraftEvidence & { reviewedAt: string; reviewerUserId: string }) | Failure {
  const qualified = qualifyPollDraftEvidence(candidate, verifiedSources, now);
  if (!qualified.ok) return qualified;
  const parsed = reviewSchema.safeParse(review);
  if (!parsed.success || Date.parse(parsed.data.reviewedAt) > now.getTime() ||
      Date.parse(parsed.data.reviewedAt) >= Date.parse(qualified.validUntil)) return failure('REVIEW_INVALID');
  const sources = z.array(sourceSchema).parse(verifiedSources);
  if (sources.some(source => Date.parse(source.verifiedAt) > Date.parse(parsed.data.reviewedAt))) {
    return failure('REVIEW_INVALID');
  }
  if (parsed.data.expectedDigest !== qualified.digest) return failure('REVIEW_DIGEST_MISMATCH');
  return { ...qualified, reviewedAt: parsed.data.reviewedAt, reviewerUserId: parsed.data.reviewerUserId };
}
