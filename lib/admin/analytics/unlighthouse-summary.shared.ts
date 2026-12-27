export type AdminUnlighthouseCategoryScores = {
  performance: number | null;
  accessibility: number | null;
  seo: number | null;
  bestPractices: number | null;
};

export type AdminUnlighthousePageScore = {
  path: string;
  scores: AdminUnlighthouseCategoryScores;
};

export type AdminUnlighthouseSummaryResult =
  | { status: 'not_configured' }
  | { status: 'unavailable'; adminUrl?: string }
  | {
      status: 'ready';
      adminUrl: string;
      generatedAt: string | null;
      aggregate: AdminUnlighthouseCategoryScores;
      pages: AdminUnlighthousePageScore[];
    };