import type { TrafficRankedEntity } from '@/lib/blog/about-suggestions-traffic.shared';

export type AboutEditorialCrossRef = {
  mediaByPolitician: Map<string, EditorialMediaRow[]>;
  issuesById: Map<string, EditorialIssueRow>;
  hearingsByIssue: Map<string, EditorialHearingRow[]>;
  sporsmalByPolitician: Map<string, EditorialSporsmalRow[]>;
  stanceTotalsByIssue: Map<string, { for: number; against: number; abstain: number; total: number }>;
  opinionCountsByIssue: Map<string, number>;
  pollVoteTotalsByIssue: Map<string, number>;
};

export type EditorialMediaRow = {
  episodeTitle: string;
  airDate: string;
  topic: string;
  summaryStance: string;
};

export type EditorialIssueRow = {
  id: string;
  title: string;
  category: string | null;
  status: string | null;
};

export type EditorialHearingRow = {
  id: string;
  title: string;
  tema: string | null;
};

export type EditorialSporsmalRow = {
  id: string;
  title: string;
  datertDato: string | null;
};

export type AboutEditorialSignals = {
  hasLiveSignals: boolean;
  searchLogDataAvailable: boolean;
  topPoliticians7: TrafficRankedEntity[];
  topPoliticians30: TrafficRankedEntity[];
  topSaker7: TrafficRankedEntity[];
  topSaker30: TrafficRankedEntity[];
  topSearchQueries7: Array<{ query: string; count: number }>;
  topSearchQueries30: Array<{ query: string; count: number }>;
  politicianNames: Map<string, string>;
  sakTitles: Map<string, string>;
  crossRef: AboutEditorialCrossRef;
};