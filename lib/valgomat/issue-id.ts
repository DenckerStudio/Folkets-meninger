import { normalizePollIssueId } from '@/lib/polls/already-exists';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';

/** Stable text key for maps and Stortinget API calls. */
export function normalizeValgomatIssueId(value: unknown): string | null {
  return normalizePollIssueId(value);
}

/** Issues that can have substantive Stortinget voteringer (numeric sak-id, not research-topic synthetic). */
export function isValgomatPartyVoteIssueId(issueId: string): boolean {
  const normalized = normalizeValgomatIssueId(issueId);
  if (!normalized) return false;
  if (isResearchTopicDedicatedIssueId(normalized)) return false;
  return /^\d+$/.test(normalized);
}