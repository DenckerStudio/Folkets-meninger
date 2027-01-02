import 'server-only';
import { getAnonSupabase, getServiceSupabase } from '@/lib/supabase';
import { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import { cacheCasesForSourceReview, SOURCE_CASE_LOOKBACK_DAYS } from './source-candidates';
import { reviewOfficialProposalItems } from './proposal-item-review';

async function eligible(issueId: string, now: Date): Promise<boolean> {
  if (!Number.isFinite(now.getTime())) return false;
  const recent = new Date(now.getTime()-SOURCE_CASE_LOOKBACK_DAYS*86400_000).toISOString();
  const cached = await getAnonSupabase().from('stortinget_issues')
    .select('id,status,last_updated_at',{count:'exact'})
    .eq('id',issueId).eq('status','pending').gte('last_updated_at',recent)
    .lte('last_updated_at',now.toISOString()).limit(2).abortSignal(AbortSignal.timeout(5_000));
  if (cached.error || cached.count !== 1 || !Array.isArray(cached.data) ||
      cacheCasesForSourceReview({rows:cached.data,count:cached.count},now)?.[0]?.id !== issueId) return false;
  // Metadata-only HEAD request; all linked polls (including non-public) are
  // excluded, and no row or private poll content is returned.
  const polls = await getServiceSupabase().from('polls')
    .select('id',{count:'exact',head:true}).eq('stortinget_issue_id',issueId)
    .abortSignal(AbortSignal.timeout(5_000));
  return !polls.error && polls.count === 0;
}

/** Caller is the admin-gated source review page. No writes or model calls. */
export function loadProposalItemReview(issueId:string) {
  return reviewOfficialProposalItems(issueId,{eligible,fetchCase:fetchOfficialCaseEvidence,
    fetchDocument:fetchOfficialProposalCandidate,now:()=>new Date()});
}
