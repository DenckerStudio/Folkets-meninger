import {
  DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS,
  type FreshnessExternalSignalKind,
} from '@/lib/freshness/external-signals';

/**
 * Felles ferskhet for avstemningsvarsel og vekkerklokke-rapporter.
 */
export type FreshnessConfig = {
  /** Siste aktivitet eldre enn dette blokkerer (med mindre unntak). */
  staleDays: number;
  /** Unntaksaktivitet må ligge innenfor dette vinduet. */
  recentDays: number;
  /** Eksterne signaler som teller som sak/høring/kalender — ikke rss_headline. */
  externalSignalKinds: readonly FreshnessExternalSignalKind[];
};

export const DEFAULT_FRESHNESS_CONFIG: FreshnessConfig = {
  staleDays: 90,
  recentDays: 30,
  externalSignalKinds: DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS,
};

export function resolveFreshnessConfig(partial?: Partial<FreshnessConfig>): FreshnessConfig {
  return { ...DEFAULT_FRESHNESS_CONFIG, ...partial };
}