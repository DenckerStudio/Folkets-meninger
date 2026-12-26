/** Query flag: return to sak after login without onboarding wizard (save trial stance first). */
export const LAGRE_STEMME_QUERY = 'lagreStemme';

export function nextPathDefersOnboarding(nextPath: string): boolean {
  const question = nextPath.indexOf('?');
  if (question === -1) return false;
  const params = new URLSearchParams(nextPath.slice(question + 1));
  const value = params.get(LAGRE_STEMME_QUERY);
  return value === '1' || value === 'true';
}

export function appendLagreStemmeToNext(nextPath: string): string {
  const [pathname, query = ''] = nextPath.split('?');
  const params = new URLSearchParams(query);
  params.set(LAGRE_STEMME_QUERY, '1');
  const merged = params.toString();
  return merged ? `${pathname}?${merged}` : `${pathname}?${LAGRE_STEMME_QUERY}=1`;
}

export function loginPathForSaveTrialStance(sakPath: string): string {
  return `/auth/login?next=${encodeURIComponent(appendLagreStemmeToNext(sakPath))}`;
}