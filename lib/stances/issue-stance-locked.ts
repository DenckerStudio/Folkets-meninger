import type { SupabaseClient } from '@supabase/supabase-js';

export type IssueStanceLockIssueRow = {
  status?: string | null;
  ferdigbehandlet?: boolean | null;
  voting_closes_at?: string | null;
};

export type IssueStanceLockHearingRow = {
  horing_status?: string | null;
  innspillsfrist?: string | null;
  status_kind?: string | null;
};

/** Issue closed for stances (mirror of DB function + `lib/sak-status`). */
export function isIssueClosedForStances(
  issue: IssueStanceLockIssueRow,
  now = new Date(),
): boolean {
  if (issue.ferdigbehandlet === true) return true;
  if (issue.status === 'closed') return true;
  if (issue.voting_closes_at) {
    const ms = new Date(issue.voting_closes_at).getTime();
    if (Number.isFinite(ms) && ms <= now.getTime()) return true;
  }
  return false;
}

/** Åpen høring på sak: innspillfrist frem i tid eller aktiv uten passert frist. */
export function isHearingOpenForStances(
  hearing: IssueStanceLockHearingRow,
  now = new Date(),
): boolean {
  const status = hearing.horing_status?.trim();
  if (status === 'Avlyst') return false;
  const fristMs = hearing.innspillsfrist
    ? new Date(hearing.innspillsfrist).getTime()
    : Number.NaN;
  const fristOpen = Number.isFinite(fristMs) && fristMs > now.getTime();

  if (status === 'Aktiv') {
    if (!Number.isFinite(fristMs)) return true;
    return fristOpen;
  }
  if (status === 'Planlagt') {
    return fristOpen;
  }
  if (hearing.status_kind === 'open') return true;
  if (hearing.status_kind === 'planned' && fristOpen) return true;
  return false;
}

export function areStancesLockedByHearings(
  hearings: readonly IssueStanceLockHearingRow[],
  now = new Date(),
): boolean {
  if (hearings.length === 0) return false;
  return !hearings.some((h) => isHearingOpenForStances(h, now));
}

export function computeIssueStancesLocked(input: {
  issue: IssueStanceLockIssueRow | null;
  relatedHearings: readonly IssueStanceLockHearingRow[];
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (input.issue && isIssueClosedForStances(input.issue, now)) return true;
  return areStancesLockedByHearings(input.relatedHearings, now);
}

export async function fetchIssueStancesLocked(
  service: SupabaseClient,
  issueId: string,
): Promise<boolean> {
  const id = issueId.trim();
  if (!id) return false;

  const { data: rpcLocked, error: rpcError } = await service.rpc('is_issue_stance_locked', {
    p_issue_id: id,
  });
  if (!rpcError && typeof rpcLocked === 'boolean') {
    return rpcLocked;
  }

  const [{ data: issue }, { data: hearings }] = await Promise.all([
    service
      .from('stortinget_issues')
      .select('status, ferdigbehandlet, voting_closes_at')
      .eq('id', id)
      .maybeSingle(),
    service
      .from('stortinget_hearings')
      .select('horing_status, innspillsfrist, status_kind')
      .contains('related_issue_ids', [id]),
  ]);

  return computeIssueStancesLocked({
    issue: issue ?? null,
    relatedHearings: Array.isArray(hearings) ? hearings : [],
  });
}

export const STANCE_LOCKED_PUBLIC_MESSAGE = 'Saken er avsluttet – du kan ikke endre holdningen.';
export const STANCE_LOCKED_UI_HEADING = 'Saken er avsluttet – endelig resultat';