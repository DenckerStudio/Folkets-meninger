/**
 * Konfigurerbar utløser for vekkerklokke (rapportutkast, ikke avstemning).
 * Lov-/regelklassifisering skjer i n8n — ikke her.
 */
export type WakeupReportConfig = {
  /** Minst én standpunktandel (%) for høy enighet. */
  minDominantSharePct: number;
  minAnalyzedCommentCount: number;
  /** Minstengasjement (kommentarer/poeng) — kan komme fra ett enkelt innlegg. */
  minEngagement: number;
  /** Vindu (dager) for idempotent request_id per tema. */
  idempotencyWindowDays: number;
  maxSignalIds: number;
};

export const DEFAULT_WAKEUP_REPORT_CONFIG: WakeupReportConfig = {
  minDominantSharePct: 85,
  minAnalyzedCommentCount: 20,
  minEngagement: 200,
  idempotencyWindowDays: 7,
  maxSignalIds: 50,
};

export function resolveWakeupReportConfig(
  partial?: Partial<WakeupReportConfig>,
): WakeupReportConfig {
  return { ...DEFAULT_WAKEUP_REPORT_CONFIG, ...partial };
}