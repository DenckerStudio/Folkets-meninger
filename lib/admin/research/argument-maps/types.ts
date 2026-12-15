export type ArgumentMapArgumentRow = {
  argument: string;
  count: number;
  delta: number;
  sourceTypes?: string[];
};

export type ArgumentMapSuggestedIssue = {
  issueId: string;
  reason: string;
};

export type ArgumentMapSuggestedQuestion = {
  question: string;
  reason: string;
};

export type ArgumentMapSourceCounts = {
  horingssvar: number;
  stortinget: number;
  rss: number;
  kommentarer: number;
};

export type AdminResearchArgumentMap = {
  id: string;
  theme: string;
  issueId: string | null;
  weekStart: string;
  argumentsFor: ArgumentMapArgumentRow[];
  argumentsAgainst: ArgumentMapArgumentRow[];
  suggestedIssues: ArgumentMapSuggestedIssue[];
  suggestedQuestions: ArgumentMapSuggestedQuestion[];
  sourceCounts: ArgumentMapSourceCounts;
  model: string | null;
  runId: string | null;
  updatedAt: string | null;
};

export type AdminResearchArgumentMapsView = {
  ready: boolean;
  tableMissing: boolean;
  themes: string[];
  weekOptions: string[];
  selectedTheme: string | null;
  selectedWeekStart: string | null;
  map: AdminResearchArgumentMap | null;
};