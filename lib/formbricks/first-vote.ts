const FIRST_VOTE_FLAG_KEY = 'fm-formbricks-first-site-vote-done';
const SAMPLE_BUCKET_KEY = 'fm-formbricks-first-vote-sample';

export function readFirstSiteVoteDone(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(FIRST_VOTE_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function markFirstSiteVoteDone(
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(FIRST_VOTE_FLAG_KEY, '1');
  } catch {
    // ignore
  }
}

/** Stable 50/50 bucket assigned once when consent is granted. */
export function readFirstVoteSurveySampleIncluded(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): boolean {
  if (!storage) return false;
  try {
    const existing = storage.getItem(SAMPLE_BUCKET_KEY);
    if (existing === 'in') return true;
    if (existing === 'out') return false;
    const included = Math.random() < 0.5;
    storage.setItem(SAMPLE_BUCKET_KEY, included ? 'in' : 'out');
    return included;
  } catch {
    return false;
  }
}

export const FORMBRICKS_FIRST_VOTE_DELAY_MS = 4000;