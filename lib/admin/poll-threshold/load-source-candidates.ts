import 'server-only';

import { getAnonSupabase, getServiceSupabase } from '@/lib/supabase';
import {
  cacheCasesForSourceReview, cacheHearingsForSourceReview, prepareSourceCandidates, shortlistSourceCandidates,
  qualifySourceCandidate, SOURCE_CASE_LIMIT, SOURCE_CASE_LOOKBACK_DAYS, SOURCE_HEARING_LIMIT,
  SOURCE_HEARING_LOOKAHEAD_DAYS, SOURCE_MEDIA_LIMIT, SOURCE_MEDIA_LOOKBACK_DAYS,
  SOURCE_POLL_LIMIT, type CompleteRows, type SourcePollReviewCandidate,
} from './source-candidates';
import { isOfficialSession, readOfficialHearingsForReview, readOfficialIssueForReview } from './source-candidate-official';

const DAY_MS = 86_400_000;
const DB_TIMEOUT_MS = 5_000;
const OFFICIAL_DEADLINE_MS = 15_000;
const ISSUE_CONCURRENCY = 4;
const MAX_SESSIONS = 4;

type ReadResponse = { data: unknown; count: number | null; error: unknown };
function complete(result: ReadResponse): CompleteRows {
  return !result.error && Array.isArray(result.data) && typeof result.count === 'number'
    ? { rows: result.data, count: result.count }
    : null;
}

function isoOffset(now: Date, days: number) {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

async function readCachedCases(now: Date): Promise<CompleteRows> {
  const result = await getAnonSupabase().from('stortinget_issues')
    .select('id,status,last_updated_at', { count: 'exact' })
    .eq('status', 'pending')
    .gte('last_updated_at', isoOffset(now, -SOURCE_CASE_LOOKBACK_DAYS))
    .lte('last_updated_at', now.toISOString())
    .order('last_updated_at', { ascending: false }).order('id')
    .limit(SOURCE_CASE_LIMIT).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  return complete(result);
}

async function readCachedHearings(now: Date): Promise<CompleteRows> {
  const result = await getAnonSupabase().from('stortinget_hearings')
    .select('id,horing_status,innspillsfrist,last_synced_at,related_issue_ids,sesjon', { count: 'exact' })
    .eq('horing_status', 'Aktiv')
    .gt('innspillsfrist', now.toISOString()).lte('innspillsfrist', isoOffset(now, SOURCE_HEARING_LOOKAHEAD_DAYS))
    // Include stale upcoming rows, then validate their timestamps. Filtering them
    // out here would turn stale hearing evidence into an apparently complete snapshot.
    .order('innspillsfrist').order('id').limit(SOURCE_HEARING_LIMIT)
    .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  return complete(result);
}

async function readPolls(issueIds: string[]): Promise<CompleteRows> {
  if (!issueIds.length) return { rows: [], count: 0 };
  // Intentional service-role metadata-only read: anon cannot see draft/archived polls.
  // No track or status filter: any historical or current linked poll is conservatively excluded.
  const result = await getServiceSupabase().from('polls')
    .select('id,track,status,stortinget_issue_id,updated_at', { count: 'exact' })
    .in('stortinget_issue_id', issueIds)
    .order('id').limit(SOURCE_POLL_LIMIT).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  return complete(result);
}

async function readRecordedMedia(issueIds: string[], now: Date): Promise<CompleteRows> {
  if (!issueIds.length) return { rows: [], count: 0 };
  // Public-source records only; no user identity, votes, holdninger, or individual events.
  const result = await getServiceSupabase().from('topic_external_signals')
    .select('id,kind,url,published_at,related_issue_ids', { count: 'exact' })
    .in('kind', ['rss_headline', 'nrk_debatten'])
    .overlaps('related_issue_ids', issueIds)
    .gte('published_at', isoOffset(now, -SOURCE_MEDIA_LOOKBACK_DAYS)).lte('published_at', now.toISOString())
    .order('id').limit(SOURCE_MEDIA_LIMIT).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  return complete(result);
}

export type SourcePollReviewSnapshot =
  | { ok: false; autoGenerate: false; reason: 'incomplete_data' }
  | {
      ok: true; autoGenerate: false; checkedAt: string;
      candidates: SourcePollReviewCandidate[];
      cachedCaseCount: number; existingPollCaseCount: number; cachedHearingCount: number;
      unlinkedHearingCount: number; unverifiedHearingCaseCount: number;
      unverifiedIssueCount: number; unexaminedCaseCount: number;
    };

function incomplete(): SourcePollReviewSnapshot {
  return { ok: false, autoGenerate: false, reason: 'incomplete_data' };
}

/** Read-only prototype. The caller is an authenticated admin page; nothing can draft or publish from this result. */
export async function loadSourcePollCandidates(): Promise<SourcePollReviewSnapshot> {
  const now = new Date();
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return incomplete();
    const [cases, hearings] = await Promise.all([readCachedCases(now), readCachedHearings(now)]);
    const validCases = cacheCasesForSourceReview(cases, now);
    const validHearings = cacheHearingsForSourceReview(hearings, now);
    if (!validCases || !validHearings) return incomplete();
    const issueIds = validCases.map(row => row.id);
    const [polls, media] = await Promise.all([readPolls(issueIds), readRecordedMedia(issueIds, now)]);
    const prepared = prepareSourceCandidates({ cases, hearings, polls, media, now });
    if (!prepared) return incomplete();

    const reviewIds = new Set(prepared.cases.map(row => row.id));
    const sessionIds = [...new Set(prepared.hearings.filter(hearing =>
      hearing.related_issue_ids.some(issueId => reviewIds.has(issueId)) && isOfficialSession(hearing.sesjon),
    ).map(hearing => hearing.sesjon as string))];
    const deadline = AbortSignal.timeout(OFFICIAL_DEADLINE_MS);
    const liveHearings = new Map<string, unknown[] | null>();
    if (sessionIds.length <= MAX_SESSIONS) {
      await Promise.all(sessionIds.map(async session => {
        liveHearings.set(session, await readOfficialHearingsForReview(session, deadline));
      }));
    }

    const shortlist = shortlistSourceCandidates(prepared, liveHearings, now);
    const verifiedSources: Array<{ sourceCase: typeof shortlist.cases[number]; detail: unknown }> = [];
    let unverifiedIssueCount = 0;
    for (let offset = 0; offset < shortlist.cases.length; offset += ISSUE_CONCURRENCY) {
      const batch = shortlist.cases.slice(offset, offset + ISSUE_CONCURRENCY);
      const results = await Promise.all(batch.map(async sourceCase => ({
        sourceCase,
        detail: await readOfficialIssueForReview(sourceCase.id, deadline),
      })));
      verifiedSources.push(...results);
    }
    // Re-read complete duplicate metadata after live source verification. Never assume the prior
    // empty result still holds, especially while an organic workflow may be preparing a draft.
    const latestPolls = await readPolls(issueIds);
    const checkedAt = new Date();
    const finalPrepared = prepareSourceCandidates({ cases, hearings, polls: latestPolls, media, now: checkedAt });
    if (!finalPrepared) return incomplete();
    const stillWithoutPoll = new Set(finalPrepared.cases.map(row => row.id));
    const candidates: SourcePollReviewCandidate[] = [];
    for (const { sourceCase, detail } of verifiedSources) {
      if (!stillWithoutPoll.has(sourceCase.id)) continue;
      if (sourceCase.verifiedHearings.some(hearing => Date.parse(hearing.deadline) <= checkedAt.getTime())) {
        unverifiedIssueCount++;
        continue;
      }
      const qualified = qualifySourceCandidate(sourceCase, detail, checkedAt);
      if (qualified) candidates.push(qualified);
      else unverifiedIssueCount++;
    }
    candidates.sort((a,b) => b.evidenceScore - a.evidenceScore ||
      Date.parse(a.verifiedHearings[0]?.deadline ?? '9999-12-31') - Date.parse(b.verifiedHearings[0]?.deadline ?? '9999-12-31') ||
      Date.parse(b.officialUpdatedAt) - Date.parse(a.officialUpdatedAt) || a.issueId.localeCompare(b.issueId));
    return {
      ok: true, autoGenerate: false, checkedAt: checkedAt.toISOString(), candidates,
      cachedCaseCount: finalPrepared.cachedCaseCount,
      existingPollCaseCount: finalPrepared.existingPollCaseCount,
      cachedHearingCount: shortlist.cachedHearingCount,
      unlinkedHearingCount: shortlist.unlinkedHearingCount,
      unverifiedHearingCaseCount: shortlist.unverifiedHearingCaseCount,
      unverifiedIssueCount, unexaminedCaseCount: shortlist.unexaminedCaseCount,
    };
  } catch {
    return incomplete();
  }
}
