export type InteresseAggregatKind = 'topic' | 'ai_group' | 'run_empty' | 'fag_sak';

export type InteresseFagSakArticle = {
  tittel: string;
  url: string;
  kilde: string;
  dato: string;
  kildetype: string | null;
};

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
  fagmedierItems: number | null;
  etatItems: number | null;
  interesseorganisasjonItems: number | null;
  omrade: string | null;
  kildetype: string | null;
  interestScore: number;
  aiGroup: string | null;
  aiOk: boolean;
  rank: number | null;
  windowHours: number;
  signalNote: string;
  sakerArticles: InteresseFagSakArticle[];
};

export type InteresseFagSakView = {
  issueName: string;
  rank: number;
  interestScore: number;
  newsItems: number;
  newsSources: number;
  fagmedierItems: number | null;
  etatItems: number | null;
  interesseorganisasjonItems: number | null;
  outlets: string[];
  dateFrom: string | null;
  dateTo: string | null;
  topicCategory: string | null;
  articles: InteresseFagSakArticle[];
  trend: {
    interestScoreDelta: number | null;
    newsItemsDelta: number | null;
  };
};

export type InteresseTopicView = {
  topic: string;
  rank: number;
  interestScore: number;
  blueskyPosts: number;
  blueskyEngagement: number;
  newsItems: number;
  newsSources: number;
  fagmedierItems: number | null;
  etatItems: number | null;
  interesseorganisasjonItems: number | null;
  omrade: string | null;
  kildetype: string | null;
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
  fagSaker: InteresseFagSakView[];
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