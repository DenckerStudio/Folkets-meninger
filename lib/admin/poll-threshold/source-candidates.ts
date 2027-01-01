import { z } from 'zod';
import { getStortingetHoringPageUrl, getStortingetSakUrl, parseStortingetDate } from '@/lib/stortinget-horinger';

export const SOURCE_CASE_LOOKBACK_DAYS = 30;
export const SOURCE_HEARING_LOOKAHEAD_DAYS = 14;
export const SOURCE_HEARING_CACHE_DAYS = 3;
export const SOURCE_MEDIA_LOOKBACK_DAYS = 14;
export const SOURCE_CASE_LIMIT = 80;
export const SOURCE_HEARING_LIMIT = 60;
export const SOURCE_POLL_LIMIT = 500;
export const SOURCE_MEDIA_LIMIT = 500;
export const SOURCE_VERIFY_LIMIT = 20;
const DAY_MS = 86_400_000;

const id = z.string().regex(/^[1-9]\d{0,11}$/);
const timestamp = z.string().min(1).refine(value => Number.isFinite(Date.parse(value)));
const cacheCase = z.object({ id, status: z.literal('pending'), last_updated_at: timestamp });
const cacheHearing = z.object({
  id, horing_status: z.literal('Aktiv'), innspillsfrist: timestamp, last_synced_at: timestamp,
  related_issue_ids: z.array(id).max(80), sesjon: z.string().nullable(),
});
const pollRow = z.object({
  id: z.string().min(1), track: z.enum(['stortinget', 'citizen', 'system']),
  status: z.enum(['draft', 'open', 'closed', 'archived', 'utløpt']), stortinget_issue_id: id,
  updated_at: timestamp,
});
const mediaRow = z.object({
  id: z.string().min(1), kind: z.enum(['rss_headline', 'nrk_debatten']),
  url: z.string().min(1), published_at: timestamp, related_issue_ids: z.array(id).max(80),
});
export type CompleteRows = { rows: unknown[]; count: number } | null;
type CachedCase = z.infer<typeof cacheCase>;
type CachedHearing = z.infer<typeof cacheHearing>;

function exactRows<T extends { id: string }>(read: CompleteRows, schema: z.ZodType<T>, limit: number): T[] | null {
  if (!read || !Number.isSafeInteger(read.count) || read.count < 0 || read.count > limit ||
      !Array.isArray(read.rows) || read.rows.length !== read.count) return null;
  const parsed = z.array(schema).safeParse(read.rows);
  if (!parsed.success || new Set(parsed.data.map(row => row.id)).size !== read.count) return null;
  return parsed.data;
}

function inPastWindow(value: string, now: number, days: number) {
  const time = Date.parse(value);
  return time <= now && time >= now - days * DAY_MS;
}

function inFutureWindow(value: string, now: number, days: number) {
  const time = Date.parse(value);
  return time > now && time <= now + days * DAY_MS;
}

export function cacheCasesForSourceReview(read: CompleteRows, now: Date): CachedCase[] | null {
  const rows = exactRows(read, cacheCase, SOURCE_CASE_LIMIT);
  return rows?.every(row => inPastWindow(row.last_updated_at, now.getTime(), SOURCE_CASE_LOOKBACK_DAYS)) ? rows : null;
}

export function cacheHearingsForSourceReview(read: CompleteRows, now: Date): CachedHearing[] | null {
  const rows = exactRows(read, cacheHearing, SOURCE_HEARING_LIMIT);
  return rows?.every(row => inFutureWindow(row.innspillsfrist, now.getTime(), SOURCE_HEARING_LOOKAHEAD_DAYS) &&
    inPastWindow(row.last_synced_at, now.getTime(), SOURCE_HEARING_CACHE_DAYS)) ? rows : null;
}

function mediaDomain(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !/\.[a-z]{2,}$/i.test(url.hostname)) return null;
    return url.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export type RecordedMedia = { count: number; domainCount: number };
export type PreparedCase = CachedCase & { recordedMedia: RecordedMedia };
export type PreparedSourceCandidates = {
  cases: PreparedCase[];
  hearings: CachedHearing[];
  cachedCaseCount: number;
  existingPollCaseCount: number;
};

export function prepareSourceCandidates(input: {
  cases: CompleteRows;
  hearings: CompleteRows;
  polls: CompleteRows;
  media: CompleteRows;
  now: Date;
}): PreparedSourceCandidates | null {
  const now = input.now.getTime();
  if (!Number.isFinite(now)) return null;
  const cases = cacheCasesForSourceReview(input.cases, input.now);
  const hearings = cacheHearingsForSourceReview(input.hearings, input.now);
  const polls = exactRows(input.polls, pollRow, SOURCE_POLL_LIMIT);
  const media = exactRows(input.media, mediaRow, SOURCE_MEDIA_LIMIT);
  if (!cases || !hearings || !polls || !media) return null;
  const caseIds = new Set(cases.map(row => row.id));
  // Any linked poll, including archive/expiry and any track, blocks the preview.
  // An unknown status, malformed timestamp or incomplete result blocks the entire snapshot.
  if (polls.some(row => !caseIds.has(row.stortinget_issue_id) || Date.parse(row.updated_at) > now)) return null;
  const blocked = new Set(polls.map(row => row.stortinget_issue_id));
  const counts = new Map<string, { count: number; domains: Set<string> }>();
  for (const row of media) {
    const domain = mediaDomain(row.url);
    if (!domain || !inPastWindow(row.published_at, now, SOURCE_MEDIA_LOOKBACK_DAYS) ||
        !row.related_issue_ids.some(issueId => caseIds.has(issueId))) return null;
    for (const issueId of new Set(row.related_issue_ids)) {
      if (!caseIds.has(issueId)) continue;
      const current = counts.get(issueId) ?? { count: 0, domains: new Set<string>() };
      current.count++;
      current.domains.add(domain);
      counts.set(issueId, current);
    }
  }
  return {
    cases: cases.filter(row => !blocked.has(row.id)).map(row => {
      const count = counts.get(row.id);
      return { ...row, recordedMedia: { count: count?.count ?? 0, domainCount: count?.domains.size ?? 0 } };
    }),
    hearings,
    cachedCaseCount: cases.length,
    existingPollCaseCount: blocked.size,
  };
}

function officialId(value: unknown): string | null {
  const stringId = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return id.safeParse(stringId).success ? String(stringId) : null;
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

export type VerifiedHearing = { id: string; deadline: string; officialUrl: string };

export function verifyExactHearing(
  cached: CachedHearing,
  source: unknown,
  now: Date,
): VerifiedHearing | null {
  const row = record(source);
  if (!row || officialId(row.id) !== cached.id || row.horing_status !== 'Aktiv' ||
      !Array.isArray(row.horing_sak_info_liste) || !row.horing_sak_info_liste.length ||
      row.horing_sak_info_liste.length > 80 || typeof row.innspillsfrist !== 'string') return null;
  // Do not substitute an application deadline or infer a link from title text.
  const deadline = parseStortingetDate(row.innspillsfrist);
  if (!deadline || !inFutureWindow(deadline.toISOString(), now.getTime(), SOURCE_HEARING_LOOKAHEAD_DAYS)) return null;
  const links = row.horing_sak_info_liste.map(item => officialId(record(item)?.sak_id));
  if (links.some(value => value === null)) return null;
  const official = [...new Set(links)].sort();
  const saved = [...new Set(cached.related_issue_ids)].sort();
  if (!saved.length || official.length !== saved.length || saved.some((value, i) => official[i] !== value)) return null;
  return { id: cached.id, deadline: deadline.toISOString(), officialUrl: getStortingetHoringPageUrl(cached.id) };
}

export type SourceShortlist = {
  cases: Array<PreparedCase & { verifiedHearings: VerifiedHearing[] }>;
  unverifiedHearingCaseCount: number;
  unexaminedCaseCount: number;
  cachedHearingCount: number;
  unlinkedHearingCount: number;
};

/** Høringer are evidence for an exact case, never a standalone poll or inferred case link. */
export function shortlistSourceCandidates(
  prepared: PreparedSourceCandidates,
  sourceHearings: ReadonlyMap<string, unknown[] | null>,
  now: Date,
): SourceShortlist {
  const issueSet = new Set(prepared.cases.map(row => row.id));
  const held = new Set<string>();
  const hearingByCase = new Map<string, VerifiedHearing[]>();
  let unlinkedHearingCount = 0;
  for (const cached of prepared.hearings) {
    const linked = [...new Set(cached.related_issue_ids)].filter(issueId => issueSet.has(issueId));
    if (!linked.length) {
      if (!cached.related_issue_ids.length) unlinkedHearingCount++;
      continue;
    }
    const list = cached.sesjon ? sourceHearings.get(cached.sesjon) : null;
    const matches = list?.filter(row => officialId(record(row)?.id) === cached.id) ?? [];
    const verified = matches.length === 1 ? verifyExactHearing(cached, matches[0], now) : null;
    if (!verified) {
      for (const issueId of linked) held.add(issueId);
      continue;
    }
    for (const issueId of linked) {
      const values = hearingByCase.get(issueId) ?? [];
      values.push(verified);
      hearingByCase.set(issueId, values);
    }
  }
  const ranked = prepared.cases.filter(row => !held.has(row.id)).map(row => ({
    ...row,
    verifiedHearings: (hearingByCase.get(row.id) ?? []).sort((a,b) =>
      Date.parse(a.deadline) - Date.parse(b.deadline) || a.id.localeCompare(b.id)),
  })).sort((a,b) => {
    const aDeadline = a.verifiedHearings[0] ? Date.parse(a.verifiedHearings[0].deadline) : Number.MAX_SAFE_INTEGER;
    const bDeadline = b.verifiedHearings[0] ? Date.parse(b.verifiedHearings[0].deadline) : Number.MAX_SAFE_INTEGER;
    return aDeadline - bDeadline || Date.parse(b.last_updated_at) - Date.parse(a.last_updated_at) || a.id.localeCompare(b.id);
  });
  return {
    cases: ranked.slice(0, SOURCE_VERIFY_LIMIT),
    unverifiedHearingCaseCount: held.size,
    unexaminedCaseCount: Math.max(0, ranked.length - SOURCE_VERIFY_LIMIT),
    cachedHearingCount: prepared.hearings.length,
    unlinkedHearingCount,
  };
}

export type SourcePollReviewCandidate = {
  issueId: string;
  title: string;
  officialUrl: string;
  /** A verified upstream update field, never the response timestamp or cache date. */
  officialUpdatedAt: string | null;
  /** Discovery timestamp from our cache; not an independently verified official date. */
  cachedUpdatedAt: string;
  state: 'needs_source_review';
  autoGenerate: false;
  evidenceScore: number;
  evidence: Array<{ label: string; points: number }>;
  verifiedHearings: VerifiedHearing[];
  recordedMedia: RecordedMedia;
};

/** Only the exact, current official detail can qualify a case for the read-only review list. */
export function qualifySourceCandidate(
  cached: SourceShortlist['cases'][number],
  source: unknown,
  now: Date,
): SourcePollReviewCandidate | null {
  const row = record(source);
  if (!row || officialId(row.id) !== cached.id || row.ferdigbehandlet !== false ||
      (row.status !== 2 && row.status !== 3) ||
      !inPastWindow(cached.last_updated_at, now.getTime(), SOURCE_CASE_LOOKBACK_DAYS)) return null;

  // /eksport/sak frequently omits sist_oppdatert_dato (including real pending
  // 200610/200614). A response timestamp is not a case update. The explicit
  // pending status is still verified; only genuine, valid update dates earn recency points.
  const parsedDate = typeof row.sist_oppdatert_dato === 'string'
    ? parseStortingetDate(row.sist_oppdatert_dato)
    : null;
  const updated = parsedDate && parsedDate.getTime() <= now.getTime() ? parsedDate : null;
  const title = [row.korttittel, row.tittel].find(value => typeof value === 'string' && value.trim()) as string | undefined;
  if (!title || title.trim().length > 500) return null;

  const evidence = [{ label: 'Eksakt sak og status under behandling, bekreftet hos Stortinget', points: 1 }];
  if (updated && inPastWindow(updated.toISOString(), now.getTime(), 7)) {
    evidence.push({ label: 'Offisiell saksoppdatering siste 7 dager', points: 1 });
  }
  if (cached.verifiedHearings.length) {
    evidence.push({ label: 'Eksakt koblet aktiv høring med innspillsfrist neste 14 dager', points: 2 });
    if (cached.verifiedHearings.some(item => inFutureWindow(item.deadline, now.getTime(), 7))) {
      evidence.push({ label: 'Innspillsfrist neste 7 dager', points: 1 });
    }
  }
  // Media counts describe recorded links, not independently verified media claims or popularity.
  return {
    issueId: cached.id,
    title: title.trim(),
    officialUrl: getStortingetSakUrl(cached.id),
    officialUpdatedAt: updated?.toISOString() ?? null,
    cachedUpdatedAt: new Date(cached.last_updated_at).toISOString(),
    state: 'needs_source_review',
    autoGenerate: false,
    evidenceScore: evidence.reduce((sum, item) => sum + item.points, 0),
    evidence,
    verifiedHearings: cached.verifiedHearings,
    recordedMedia: cached.recordedMedia,
  };
}

/** Unknown official dates carry no freshness tie-breaker; cache dates are for discovery only. */
export function compareSourceReviewCandidates(a: SourcePollReviewCandidate, b: SourcePollReviewCandidate): number {
  return b.evidenceScore - a.evidenceScore ||
    Date.parse(a.verifiedHearings[0]?.deadline ?? '9999-12-31') - Date.parse(b.verifiedHearings[0]?.deadline ?? '9999-12-31') ||
    (b.officialUpdatedAt ? Date.parse(b.officialUpdatedAt) : 0) - (a.officialUpdatedAt ? Date.parse(a.officialUpdatedAt) : 0) ||
    a.issueId.localeCompare(b.issueId);
}
