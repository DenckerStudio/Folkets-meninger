import type { PartikartetFilters } from '@/lib/partikartet/filters';

export type PartikartetFilterOptions = {
  sessions: string[];
  committees: string[];
  topics: string[];
};
import type { CrossBlocSurprise, PartyPairCell } from '@/lib/partikartet/party-pair-agreement';

export type PartikartetVoteExample = {
  issueId: string;
  sakTitle: string;
  voteringId: string;
  voteringTema: string;
  votedAtIso: string | null;
  partyA: string;
  partyB: string;
  voteA: 'for' | 'mot';
  voteB: 'for' | 'mot';
};

export type PartikartetPartyRankings = {
  allies: Array<{ partyId: string; comparable: number; agree: number; agreementPercent: number | null }>;
  opposites: Array<{ partyId: string; comparable: number; agree: number; agreementPercent: number | null }>;
};

export type PartikartetPairDetail = {
  partyA: string;
  partyB: string;
  stats: PartyPairCell;
  agreedExamples: PartikartetVoteExample[];
  disagreedExamples: PartikartetVoteExample[];
};

export type PartikartetPayload = {
  ok: true;
  filters: PartikartetFilters;
  filtersLabel: {
    period: string;
    committee: string | null;
    topic: string | null;
    sessionId: string | null;
  };
  methodology: string;
  partyIds: string[];
  matrix: Record<string, PartyPairCell>;
  rankingsByParty: Record<string, PartikartetPartyRankings>;
  crossBlocSurprises: CrossBlocSurprise[];
  filterOptions: PartikartetFilterOptions;
  issuesScanned: number;
  voteringsEvaluated: number;
  comparableVoteringer: number;
  empty: boolean;
  emptyMessage: string | null;
  pairDetail: PartikartetPairDetail | null;
};