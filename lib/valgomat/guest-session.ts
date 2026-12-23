import { isIssueStance, type IssueStance } from '@/lib/stances/types';
import type { EngagedUserStance } from '@/lib/valgomat/alignment';
import { normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

export const VALGOMAT_GUEST_SESSION_KEY = 'fm_valgomat_guest_v1' as const;
export const VALGOMAT_GUEST_SESSION_VERSION = 1 as const;

export type ValgomatGuestStanceAnswer = {
  stortinget_issue_id: string;
  stance: IssueStance;
  title: string | null;
  answered_at: string;
};

export type ValgomatGuestSession = {
  version: typeof VALGOMAT_GUEST_SESSION_VERSION;
  answers: Record<string, ValgomatGuestStanceAnswer>;
  completed_at: string | null;
};

function emptySession(): ValgomatGuestSession {
  return { version: VALGOMAT_GUEST_SESSION_VERSION, answers: {}, completed_at: null };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseValgomatGuestSession(raw: string | null | undefined): ValgomatGuestSession {
  if (!raw?.trim()) return emptySession();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== VALGOMAT_GUEST_SESSION_VERSION) {
      return emptySession();
    }
    if (!isRecord(parsed.answers)) return emptySession();

    const answers: Record<string, ValgomatGuestStanceAnswer> = {};
    for (const [key, value] of Object.entries(parsed.answers)) {
      if (!isRecord(value)) continue;
      const issueId = normalizeValgomatIssueId(
        typeof value.stortinget_issue_id === 'string' ? value.stortinget_issue_id : key,
      );
      if (!issueId) continue;
      if (!isIssueStance(value.stance)) continue;
      const answeredAt =
        typeof value.answered_at === 'string' && value.answered_at.trim()
          ? value.answered_at
          : new Date(0).toISOString();
      const title =
        typeof value.title === 'string' ? value.title : value.title === null ? null : null;
      answers[issueId] = {
        stortinget_issue_id: issueId,
        stance: value.stance,
        title,
        answered_at: answeredAt,
      };
    }

    const completedAt =
      typeof parsed.completed_at === 'string' && parsed.completed_at.trim()
        ? parsed.completed_at
        : null;

    return { version: VALGOMAT_GUEST_SESSION_VERSION, answers, completed_at: completedAt };
  } catch {
    return emptySession();
  }
}

export function serializeValgomatGuestSession(session: ValgomatGuestSession): string {
  return JSON.stringify(session);
}

export function upsertValgomatGuestAnswer(
  session: ValgomatGuestSession,
  answer: Omit<ValgomatGuestStanceAnswer, 'answered_at'> & { answered_at?: string },
): ValgomatGuestSession {
  const issueId = normalizeValgomatIssueId(answer.stortinget_issue_id);
  if (!issueId || !isIssueStance(answer.stance)) return session;

  return {
    ...session,
    completed_at: null,
    answers: {
      ...session.answers,
      [issueId]: {
        stortinget_issue_id: issueId,
        stance: answer.stance,
        title: answer.title,
        answered_at: answer.answered_at ?? new Date().toISOString(),
      },
    },
  };
}

export function markValgomatGuestSessionComplete(session: ValgomatGuestSession): ValgomatGuestSession {
  return {
    ...session,
    completed_at: new Date().toISOString(),
  };
}

export function guestSessionToEngagedStances(session: ValgomatGuestSession): EngagedUserStance[] {
  const out: EngagedUserStance[] = [];
  for (const row of Object.values(session.answers)) {
    if (row.stance !== 'enig' && row.stance !== 'uenig') continue;
    const issueId = normalizeValgomatIssueId(row.stortinget_issue_id);
    if (!issueId) continue;
    out.push({
      stortinget_issue_id: issueId,
      title: row.title,
      stance: row.stance,
      updated_at: row.answered_at,
    });
  }
  out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return out;
}

export function readValgomatGuestSessionFromStorage(
  storage: Pick<Storage, 'getItem'> | null | undefined,
): ValgomatGuestSession {
  if (!storage) return emptySession();
  return parseValgomatGuestSession(storage.getItem(VALGOMAT_GUEST_SESSION_KEY));
}

export function writeValgomatGuestSessionToStorage(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  session: ValgomatGuestSession,
): void {
  if (!storage) return;
  try {
    storage.setItem(VALGOMAT_GUEST_SESSION_KEY, serializeValgomatGuestSession(session));
  } catch {
    // sessionStorage unavailable — ignore.
  }
}