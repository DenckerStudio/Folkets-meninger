import { partikartetPairDetailMatchesSelection } from '@/lib/partikartet/client-query';
import { parsePartikartetPeriod, type PartikartetFilters } from '@/lib/partikartet/filters';
import { computeGroupAgreement } from '@/lib/sammenlign/agreement';
import type { PartyPairCell } from '@/lib/partikartet/party-pair-agreement';
import type { PartikartetPairDetail } from '@/lib/partikartet/types';

/** A payload is eligible for display only for the exact request it belongs to.
 * The key includes current filters and, for the pair request, the ordered pair.
 * Retry generation prevents a superseded response from being treated as current.
 */
export type PartikartetReadState<T> =
  | { key:string; status:'loading' }
  | { key:string; status:'ready'; data:T }
  | { key:string; status:'error'; message:string };

export function partikartetMainReadKey(filterQuery:string, generation:number): string {
  return JSON.stringify(['main',filterQuery,generation]);
}

export function partikartetPairReadKey(filterQuery:string, pairA:string, pairB:string, generation:number): string {
  return JSON.stringify(['pair',filterQuery,pairA,pairB,generation]);
}

export function currentPartikartetRead<T>(
  state:PartikartetReadState<T> | null, key:string,
): PartikartetReadState<T> {
  return state?.key === key ? state : {key,status:'loading'};
}

/** Validate the explicit requested filters against the returned filter identity.
 * Current-session default is configured on the server, not assumed by the
 * browser; an explicitly selected session must always match exactly.
 */
export function partikartetResponseMatchesQuery(filters:PartikartetFilters | null | undefined, filterQuery:string) {
  if (!filters) return false;
  const params=new URLSearchParams(filterQuery);
  const period=parsePartikartetPeriod(params.get('period'));
  const session=params.get('session')?.trim() || null;
  return filters.period === period &&
    filters.committee === (params.get('committee')?.trim() || null) &&
    filters.topic === (params.get('topic')?.trim() || null) &&
    (session !== null ? filters.sessionId === session :
      period === 'current_session' ? typeof filters.sessionId === 'string' && filters.sessionId.trim() !== '' : filters.sessionId === null);
}

/** Check the source-provided statistics against the existing comparison rule;
 * never synthesize a percentage or treat a missing value as zero.
 */
export function validPartikartetPairStats(stats:PartyPairCell | null | undefined): stats is PartyPairCell {
  return Boolean(stats && Number.isSafeInteger(stats.comparable) && Number.isSafeInteger(stats.agree) &&
    stats.comparable >= 0 && stats.agree >= 0 && stats.agree <= stats.comparable &&
    stats.agreementPercent === computeGroupAgreement(stats.comparable,stats.agree).agreementPercent);
}

/** The server's calculations are unchanged; reject examples for another pair
 * rather than displaying them under the current parties' names.
 */
export function validatePartikartetPairDetail(
  detail:PartikartetPairDetail | null | undefined, pairA:string, pairB:string,
): {ok:true;detail:PartikartetPairDetail | null} | {ok:false} {
  if (detail === null) return {ok:true,detail:null};
  if (!detail || !partikartetPairDetailMatchesSelection(detail,pairA,pairB) ||
      !validPartikartetPairStats(detail.stats) || !Array.isArray(detail.agreedExamples) || !Array.isArray(detail.disagreedExamples)) {
    return {ok:false};
  }
  const examples=[...detail.agreedExamples,...detail.disagreedExamples];
  if (examples.some(ex => !partikartetPairDetailMatchesSelection(ex,pairA,pairB) ||
    (ex.voteA !== 'for' && ex.voteA !== 'mot') || (ex.voteB !== 'for' && ex.voteB !== 'mot')) ||
    detail.agreedExamples.some(ex=>ex.voteA !== ex.voteB) || detail.disagreedExamples.some(ex=>ex.voteA === ex.voteB)) {
    return {ok:false};
  }
  return {ok:true,detail};
}
