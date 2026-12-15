/**
 * Felles ferskhet for avstemningsvarsel og vekkerklokke-rapporter.
 */
export type FreshnessConfig = {
  /** Siste aktivitet eldre enn dette blokkerer (med mindre unntak). */
  staleDays: number;
  /** Unntaksaktivitet må ligge innenfor dette vinduet. */
  recentDays: number;
};

export const DEFAULT_FRESHNESS_CONFIG: FreshnessConfig = {
  staleDays: 90,
  recentDays: 30,
};

export function resolveFreshnessConfig(partial?: Partial<FreshnessConfig>): FreshnessConfig {
  return { ...DEFAULT_FRESHNESS_CONFIG, ...partial };
}