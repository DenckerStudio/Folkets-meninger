/** CSS selectors whose text is masked in Rybbit session replay (see data-replay-mask-text-selectors). */
export const RYBBIT_REPLAY_MASK_TEXT_SELECTORS = [
  '.rr-mask',
  '[data-fm-formbricks]',
  '[data-fm-political-ui]',
  '[data-poll-ballot]',
  '[data-stance-choice]',
  '[data-create-stance]',
  '[data-composer]',
  'textarea',
  'input[type="text"]',
  'input[type="email"]',
  'input[type="search"]',
  'input[type="tel"]',
  'input[type="url"]',
  'input[type="password"]',
  'input:not([type])',
] as const;

/** Paths where the Rybbit tracker should not run (data-skip-patterns). */
export const RYBBIT_SKIP_PATTERNS = ['/admin/**'] as const;

/** Elements excluded entirely from session replay (data-replay-block-selector). */
export const RYBBIT_REPLAY_BLOCK_SELECTOR =
  '.rr-block,[data-fm-rybbit-block],[data-fm-formbricks],[#formbricks-modal],[id^="formbricks"]';

export const RYBBIT_REPLAY_MASK_TEXT_SELECTORS_JSON = JSON.stringify(
  RYBBIT_REPLAY_MASK_TEXT_SELECTORS,
);

export const RYBBIT_SKIP_PATTERNS_JSON = JSON.stringify(RYBBIT_SKIP_PATTERNS);