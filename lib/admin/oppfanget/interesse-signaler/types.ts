export type InteresseAggregatKind = 'topic' | 'ai_group' | 'run_empty';

export type InteresseAggregatRow = {
  n8nId: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  runKey: string;
  runAt: string;
  kind: InteresseAggregatKind;
  topic: string;
  blueskyPosts: number;
  blueskyEngagement: number;
  newsItems: number;
  newsSources: number;
  interestScore: number;
  aiGroup: string | null;
  aiOk: boolean;
  rank: number | null;
  windowHours: number;
  signalNote: string;
};

export type InteresseTopicView = {
  topic: string;
  rank: number;
  interestScore: number;
  blueskyPosts: number;
  blueskyEngagement: number;
  newsItems: number;
  newsSources: number;
  aiGroup: string | null;
  trend: {
    interestScoreDelta: number | null;
    blueskyPostsDelta: number | null;
    newsItemsDelta: number | null;
  };
};

export type InteresseGroupView = {
  groupName: string;
  memberTopics: string[];
  interestScore: number;
  blueskyPosts: number;
  blueskyEngagement: number;
  newsItems: number;
  trend: {
    interestScoreDelta: number | null;
    blueskyPostsDelta: number | null;
    newsItemsDelta: number | null;
  };
};

export type InteresseRunView = {
  runKey: string;
  runAt: string;
  possiblyIncomplete: boolean;
  empty: boolean;
  topics: InteresseTopicView[];
  groups: InteresseGroupView[];
};

export type InteresseSignalerPayload = {
  collectedAtIso: string | null;
  collectedAtOslo: string | null;
  stale: boolean;
  /** Ingen rader i data table (forskjellig fra run_empty). */
  emptyTable: boolean;
  signalNote: string;
  windowHours: number;
  unavailable: boolean;
  latestRun: InteresseRunView | null;
  trendRunAtIso: string | null;
};