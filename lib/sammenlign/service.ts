import 'server-only';

import type { SakVotering } from '@/lib/alignment/types';
import { fetchPolitikerActivityCounts } from '@/lib/politikere-oversikt-db';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import {
  allComparableVotesAgree,
  computeGroupAgreement,
  isComparableVote,
  type ComparableVote,
} from '@/lib/sammenlign/agreement';
import { loadSammenlignIssueCorpus } from '@/lib/sammenlign/issue-corpus';
import {
  fetchVoteringsresultatRows,
  partyAttendanceStats,
  partyStanceFromRows,
  representantVoteFromRows,
} from '@/lib/sammenlign/votering-results';
import {
  createSammenlignVoteringCache,
  getSakVoteringerCached,
  getVoteringsresultatRowsCached,
} from '@/lib/sammenlign/votering-cache';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import {
  isProtocolVotering,
  pickPrimaryVotering,
  sakVoteringTimeMs,
} from '@/lib/stortinget-voteringer';

export type SammenlignVoteringHighlight = {
  issueId: string;
  sakTitle: string;
  voteringId: string;
  voteringTema: string;
  votedAtIso: string | null;
  votes: Array<{ id: string; label: string; vote: ComparableVote }>;
};

export type SammenlignPartyEntity = {
  kind: 'parti';
  id: string;
  name: string;
  stats: {
    voteringerMedPartilinje: number;
    for: number;
    mot: number;
    ikke_tilstede: number;
    repStemmerTotalt: number;
  };
};

export type SammenlignPolitikerEntity = {
  kind: 'politiker';
  id: string;
  name: string;
  partyId: string;
  partyName: string;
  fylke: string;
  stats: {
    voteringer: number;
    for: number;
    mot: number;
    ikke_tilstede: number;
    sporsmalSesjon: number;
    saker: number;
  };
};

export type SammenlignResult = {
  mode: 'partier' | 'politikere';
  agreement: ReturnType<typeof computeGroupAgreement>;
  entities: Array<SammenlignPartyEntity | SammenlignPolitikerEntity>;
  disagreements: SammenlignVoteringHighlight[];
  recentAgreements: SammenlignVoteringHighlight[];
  issuesScanned: number;
  voteringsEvaluated: number;
};

type VoteringRecord = {
  issueId: string;
  sakTitle: string;
  voteringId: string;
  voteringTema: string;
  votedAtIso: string | null;
  rows: Awaited<ReturnType<typeof fetchVoteringsresultatRows>>;
};

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R | null>,
): Promise<R[]> {
  const out: R[] = [];
  let index = 0;
  async function worker(): Promise<void> {
    while (index < items.length) {
      const current = index;
      index += 1;
      const result = await fn(items[current]);
      if (result) out.push(result);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

async function resolvePrimaryVotering(
  issueId: string,
  sakTitle: string,
  cache: ReturnType<typeof createSammenlignVoteringCache>,
): Promise<VoteringRecord | null> {
  const voteringer = await getSakVoteringerCached(cache, issueId);
  const substantive = voteringer.filter((v) => !isProtocolVotering(v));
  const primary = pickPrimaryVotering(substantive.length > 0 ? substantive : voteringer);
  if (!primary || typeof primary.votering_id !== 'number') return null;

  const voteringId = String(primary.votering_id);
  const rows = await getVoteringsresultatRowsCached(cache, voteringId);
  if (rows.length === 0) return null;

  const ms = sakVoteringTimeMs(primary as SakVotering);
  return {
    issueId,
    sakTitle,
    voteringId,
    voteringTema: primary.votering_tema?.trim() || 'Votering',
    votedAtIso: ms ? new Date(ms).toISOString() : null,
    rows,
  };
}

function extractVotesForParties(record: VoteringRecord, partyIds: string[]): ComparableVote[] | null {
  const votes = partyIds.map((partyId) => partyStanceFromRows(record.rows, partyId));
  if (!votes.every((v) => v === 'for' || v === 'mot')) return null;
  return votes;
}

function extractVotesForPolitikere(
  record: VoteringRecord,
  politikerIds: string[],
): ComparableVote[] | null {
  const votes = politikerIds.map((id) => representantVoteFromRows(record.rows, id));
  if (!votes.every((v) => isComparableVote(v))) return null;
  return votes as ComparableVote[];
}

function buildHighlight(
  record: VoteringRecord,
  entityIds: string[],
  entityLabels: Map<string, string>,
  votes: ComparableVote[],
): SammenlignVoteringHighlight {
  return {
    issueId: record.issueId,
    sakTitle: record.sakTitle,
    voteringId: record.voteringId,
    voteringTema: record.voteringTema,
    votedAtIso: record.votedAtIso,
    votes: entityIds.map((id, idx) => ({
      id,
      label: entityLabels.get(id) ?? id,
      vote: votes[idx],
    })),
  };
}

export async function computeSammenlignPartier(partyIds: string[]): Promise<SammenlignResult> {
  const cache = createSammenlignVoteringCache();
  const issues = await loadSammenlignIssueCorpus();
  const records = await mapWithConcurrency(issues, 6, (issue) =>
    resolvePrimaryVotering(issue.issueId, issue.title, cache),
  );

  const entityLabels = new Map(partyIds.map((id) => [id, PARTY_LABELS[id] ?? id]));

  const partyStats = new Map(
    partyIds.map((id) => [
      id,
      { voteringerMedPartilinje: 0, for: 0, mot: 0, ikke_tilstede: 0, repStemmerTotalt: 0 },
    ]),
  );

  let comparable = 0;
  let agree = 0;
  const disagreementRows: SammenlignVoteringHighlight[] = [];
  const agreementRows: SammenlignVoteringHighlight[] = [];

  for (const record of records) {
    for (const partyId of partyIds) {
      const attendance = partyAttendanceStats(record.rows, partyId);
      const stats = partyStats.get(partyId);
      if (!stats) continue;
      stats.repStemmerTotalt += attendance.total;
      stats.for += attendance.for;
      stats.mot += attendance.mot;
      stats.ikke_tilstede += attendance.ikke_tilstede;
      const stance = partyStanceFromRows(record.rows, partyId);
      if (stance) stats.voteringerMedPartilinje += 1;
    }

    const votes = extractVotesForParties(record, partyIds);
    if (!votes) continue;

    comparable += 1;
    const highlight = buildHighlight(record, partyIds, entityLabels, votes);
    if (allComparableVotesAgree(votes)) {
      agree += 1;
      agreementRows.push(highlight);
    } else {
      disagreementRows.push(highlight);
    }
  }

  disagreementRows.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));
  agreementRows.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));

  const entities: SammenlignPartyEntity[] = partyIds.map((id) => ({
    kind: 'parti',
    id,
    name: PARTY_LABELS[id] ?? id,
    stats: partyStats.get(id) ?? {
      voteringerMedPartilinje: 0,
      for: 0,
      mot: 0,
      ikke_tilstede: 0,
      repStemmerTotalt: 0,
    },
  }));

  return {
    mode: 'partier',
    agreement: computeGroupAgreement(comparable, agree),
    entities,
    disagreements: disagreementRows.slice(0, 8),
    recentAgreements: agreementRows.slice(0, 6),
    issuesScanned: issues.length,
    voteringsEvaluated: records.length,
  };
}

export async function computeSammenlignPolitikere(politikerIds: string[]): Promise<SammenlignResult> {
  const cache = createSammenlignVoteringCache();
  const roster = await getPolitikereOversikt();
  const byId = new Map(roster.map((rep) => [String(rep.id), rep]));
  const selected = politikerIds.map((id) => byId.get(id)).filter((rep) => rep != null);
  if (selected.length !== politikerIds.length) {
    throw new SammenlignServiceError('Fant ikke alle valgte politikere', 'not_found');
  }

  const activity = await fetchPolitikerActivityCounts(selected);

  const issues = await loadSammenlignIssueCorpus();
  const records = await mapWithConcurrency(issues, 6, (issue) =>
    resolvePrimaryVotering(issue.issueId, issue.title, cache),
  );

  const entityLabels = new Map(
    selected.map((rep) => [String(rep.id), `${rep.fornavn} ${rep.etternavn}`.trim()]),
  );

  const voteStats = new Map(
    politikerIds.map((id) => [id, { voteringer: 0, for: 0, mot: 0, ikke_tilstede: 0 }]),
  );

  let comparable = 0;
  let agree = 0;
  const disagreementRows: SammenlignVoteringHighlight[] = [];
  const agreementRows: SammenlignVoteringHighlight[] = [];

  for (const record of records) {
    for (const personId of politikerIds) {
      const vote = representantVoteFromRows(record.rows, personId);
      const stats = voteStats.get(personId);
      if (!stats || !vote) continue;
      stats.voteringer += 1;
      if (vote === 'for') stats.for += 1;
      else if (vote === 'mot') stats.mot += 1;
      else stats.ikke_tilstede += 1;
    }

    const votes = extractVotesForPolitikere(record, politikerIds);
    if (!votes) continue;

    comparable += 1;
    const highlight = buildHighlight(record, politikerIds, entityLabels, votes);
    if (allComparableVotesAgree(votes)) {
      agree += 1;
      agreementRows.push(highlight);
    } else {
      disagreementRows.push(highlight);
    }
  }

  disagreementRows.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));
  agreementRows.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));

  const entities: SammenlignPolitikerEntity[] = selected.map((rep) => {
    const id = String(rep.id);
    const activityCounts = activity.get(id);
    return {
      kind: 'politiker',
      id,
      name: `${rep.fornavn} ${rep.etternavn}`.trim(),
      partyId: rep.parti.id,
      partyName: rep.parti.navn,
      fylke: rep.fylke.navn,
      stats: {
        ...(voteStats.get(id) ?? { voteringer: 0, for: 0, mot: 0, ikke_tilstede: 0 }),
        sporsmalSesjon: activityCounts?.sporsmal_count ?? rep.sporsmal_count ?? 0,
        saker: activityCounts?.saker_count ?? rep.saker_count ?? 0,
      },
    };
  });

  return {
    mode: 'politikere',
    agreement: computeGroupAgreement(comparable, agree),
    entities,
    disagreements: disagreementRows.slice(0, 8),
    recentAgreements: agreementRows.slice(0, 6),
    issuesScanned: issues.length,
    voteringsEvaluated: records.length,
  };
}

export class SammenlignServiceError extends Error {
  readonly code: 'not_found' | 'invalid';

  constructor(message: string, code: 'not_found' | 'invalid' = 'invalid') {
    super(message);
    this.name = 'SammenlignServiceError';
    this.code = code;
  }
}

export async function computeSammenlign(
  mode: 'partier' | 'politikere',
  ids: string[],
): Promise<SammenlignResult> {
  if (mode === 'partier') return computeSammenlignPartier(ids);
  return computeSammenlignPolitikere(ids);
}