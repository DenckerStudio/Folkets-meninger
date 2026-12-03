import {
  isTrustedVerdictComment,
  shaMatchesHead,
  type ReviewVerdictOutcome,
  type VerdictCommentLike,
} from '@/lib/admin/local-ai-hub/verdict-parser';

/** «LOCAL-REVIEW PASS @abc123…» (valgfritt ** rundt PASS) */
const LOCAL_REVIEW_VERDICT_RE =
  /LOCAL-REVIEW\s+(PASS|FAIL)\s*@\*{0,2}\s*[`'"]?([0-9a-f]{7,40})/gi;

function firstLocalReviewInBody(body: string): { outcome: 'pass' | 'fail'; sha: string } | null {
  let earliestIndex = Number.POSITIVE_INFINITY;
  let result: { outcome: 'pass' | 'fail'; sha: string } | null = null;
  const re = new RegExp(LOCAL_REVIEW_VERDICT_RE.source, LOCAL_REVIEW_VERDICT_RE.flags);
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    const outcomeRaw = match[1]?.toUpperCase();
    const sha = match[2]?.toLowerCase();
    if (!sha || (outcomeRaw !== 'PASS' && outcomeRaw !== 'FAIL') || match.index === undefined) {
      continue;
    }
    const outcome = outcomeRaw === 'PASS' ? 'pass' : 'fail';
    if (match.index < earliestIndex) {
      earliestIndex = match.index;
      result = { outcome, sha };
    }
  }
  return result;
}

export function parseLocalReviewFromComments(
  comments: VerdictCommentLike[],
  headSha: string,
): ReviewVerdictOutcome {
  const trusted = comments.filter((c) => isTrustedVerdictComment(c.author_association));
  const sorted = [...trusted].sort((a, b) => {
    const ta = a.created_at ? Date.parse(a.created_at) : 0;
    const tb = b.created_at ? Date.parse(b.created_at) : 0;
    return tb - ta;
  });

  for (const c of sorted) {
    const hit = firstLocalReviewInBody(c.body ?? '');
    if (!hit) continue;
    if (shaMatchesHead(hit.sha, headSha)) {
      return hit.outcome;
    }
    return 'unknown';
  }
  return 'unknown';
}

export function localReviewLabel(outcome: ReviewVerdictOutcome): string {
  switch (outcome) {
    case 'pass':
      return 'Godkjent';
    case 'fail':
      return 'Avvist';
    case 'unknown':
      return 'Mangler';
    default: {
      const _exhaustive: never = outcome;
      return _exhaustive;
    }
  }
}