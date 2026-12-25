export const ADMIN_RECOMMENDATION_KINDS = [
  'blog_topic',
  'issue',
  'politician',
  'trend',
] as const;

export type AdminRecommendationKind = (typeof ADMIN_RECOMMENDATION_KINDS)[number];

export type AdminRecommendationMetrics = {
  pageviews: number | null;
  visitors: number | null;
  changePct: number | null;
  previousPageviews: number | null;
  pageviews30d: number | null;
  visitors30d: number | null;
};

export type AdminRecommendationLink = {
  label: string;
  path: string;
};

export type AdminRecommendationRefType = 'issue' | 'politician' | 'blog_post';

export type AdminRecommendationRef = {
  type: AdminRecommendationRefType | null;
  id: string | null;
};

export type AdminRecommendationItem = {
  kind: AdminRecommendationKind;
  title: string;
  reason: string;
  priority: 1 | 2 | 3;
  metrics: AdminRecommendationMetrics | null;
  links: AdminRecommendationLink[];
  ref: AdminRecommendationRef | null;
};

export type AdminRecommendationsSnapshot = {
  id: string;
  runDate: string;
  generatedAt: string;
  storedAt: string;
  periodDays: number;
  model: string;
  sourceSummary: string | null;
  items: AdminRecommendationItem[];
};

export type AdminRecommendationsLoadResult = {
  ready: boolean;
  snapshot: AdminRecommendationsSnapshot | null;
};