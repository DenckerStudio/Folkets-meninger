export type AdminUnlighthouseCategoryScores = {
  performance: number | null;
  accessibility: number | null;
  seo: number | null;
  bestPractices: number | null;
};

export type AdminUnlighthousePageScore = {
  path: string;
  scores: AdminUnlighthouseCategoryScores;
  /** Minst én kategori under 50 */
  belowThreshold?: boolean;
};

export type AdminUnlighthouseSummaryResult =
  | { status: 'not_configured' }
  | {
      status: 'unavailable';
      /** Kun offentlige URL-er — aldri interne/LAN-adresser i nettleserlenker */
      browserAdminUrl?: string;
      message?: string;
    }
  | {
      status: 'ready';
      browserAdminUrl: string | null;
      generatedAt: string | null;
      aggregate: AdminUnlighthouseCategoryScores;
      pages: AdminUnlighthousePageScore[];
    };