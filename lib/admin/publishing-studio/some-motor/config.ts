export const AUTO_SOME_CHANNELS = ['x', 'bluesky'] as const;

export type AutoSomeChannel = (typeof AUTO_SOME_CHANNELS)[number];

export type SomeMotorFreshnessConfig = {
  staleAfterDays: number;
  recentActivityDays: number;
  researchSeriousnessMin: number;
  blogLookbackDays: number;
  debattenLookbackDays: number;
  stortingetLookbackDays: number;
  stortingetCandidateLimit: number;
};

function readPositiveInt(envKey: string, fallback: number): number {
  const raw = process.env[envKey]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function readSomeMotorFreshnessConfig(): SomeMotorFreshnessConfig {
  return {
    staleAfterDays: readPositiveInt('PUBLISHING_SOME_STALE_DAYS', 90),
    recentActivityDays: readPositiveInt('PUBLISHING_SOME_RECENT_ACTIVITY_DAYS', 30),
    researchSeriousnessMin: readPositiveInt('PUBLISHING_SOME_RESEARCH_SERIOUSNESS_MIN', 55),
    blogLookbackDays: readPositiveInt('PUBLISHING_SOME_BLOG_LOOKBACK_DAYS', 14),
    debattenLookbackDays: readPositiveInt('PUBLISHING_SOME_DEBATTEN_LOOKBACK_DAYS', 14),
    stortingetLookbackDays: readPositiveInt('PUBLISHING_SOME_STORTINGET_LOOKBACK_DAYS', 14),
    stortingetCandidateLimit: readPositiveInt('PUBLISHING_SOME_STORTINGET_CANDIDATE_LIMIT', 4),
  };
}