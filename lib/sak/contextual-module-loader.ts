import { fetchPendingCaseDetail } from '@/lib/blog/pending-case-source-reader';
import { confirmContextModule, reviewedContextCandidate, type ContextEligibility } from './contextual-module';

/** One fresh, bounded status request, and only for an exact source-bound registered case. */
export async function loadRegisteredContextModule(input: ContextEligibility, fetcher: typeof fetch = fetch, now = Date.now) {
  if (!reviewedContextCandidate(input, now())) return null;
  const signal = AbortSignal.timeout(2500);
  let used = false;
  const boundedFetch: typeof fetch = async (url, init) => {
    if (used) throw new Error('Only one official status request is permitted');
    used = true;
    const response = await fetcher(url, { ...init, cache: 'no-store', redirect: 'error', signal });
    if (response.redirected || response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      throw new Error('Unexpected status redirect');
    }
    return response;
  };
  const fresh = await fetchPendingCaseDetail(input.caseId, boundedFetch);
  const checkedAtMs = now();
  return confirmContextModule(input, fresh, checkedAtMs, now());
}
