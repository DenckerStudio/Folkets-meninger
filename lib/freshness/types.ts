/** Fast kode for strukturert logging og API-svar. */
export type FreshnessReasonCode =
  | 'fresh'
  | 'stale_no_exception'
  | 'exception_new_related_item'
  | 'exception_research_threshold'
  | 'exception_recent_opinion';

export type FreshnessExceptionKind =
  | 'new_related_item'
  | 'research_threshold'
  | 'recent_opinion';

/** Inndata til ren beslutningsfunksjon (uten DB). */
export type FreshnessDecisionFacts = {
  last_activity_at: string;
  related_new_item_at?: string | null;
  passes_research_threshold?: boolean;
  latest_opinion_at?: string | null;
};

export type FreshnessDecision = {
  allowed: boolean;
  reason: FreshnessReasonCode;
  exception?: FreshnessExceptionKind;
};

export type FreshnessLogPayload = {
  scope: 'poll_threshold' | 'wakeup_report' | 'some_motor';
  kind: 'issue' | 'hearing' | 'topic';
  id: string;
  reason: FreshnessReasonCode;
  exception?: FreshnessExceptionKind;
  last_activity_at: string;
  related_new_item_at?: string | null;
  latest_opinion_at?: string | null;
  passes_research_threshold?: boolean;
  age_days: number;
};