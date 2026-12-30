/** Semantiske kodehandlinger for mikro-undersøkelser i Formbricks (ingen PII). */
export const FORMBRICKS_ACTION_POLL_VOTED = 'poll_voted' as const;
export const FORMBRICKS_ACTION_OPINION_SUBMITTED = 'opinion_submitted' as const;
export const FORMBRICKS_ACTION_SAK_VIEWED = 'sak_viewed' as const;
export const FORMBRICKS_ACTION_BLOGG_READ = 'blogg_read' as const;
export const FORMBRICKS_ACTION_FIRST_POLL_VOTED = 'first_poll_voted' as const;

export type FormbricksActionCode =
  | typeof FORMBRICKS_ACTION_POLL_VOTED
  | typeof FORMBRICKS_ACTION_OPINION_SUBMITTED
  | typeof FORMBRICKS_ACTION_SAK_VIEWED
  | typeof FORMBRICKS_ACTION_BLOGG_READ
  | typeof FORMBRICKS_ACTION_FIRST_POLL_VOTED;