import type { IssueStance } from '@/lib/stances/types';

export const TRIAL_STANCE_STORAGE_KEY = 'fm.trial-stance.v1';

const VALID_STANCES: readonly IssueStance[] = ['enig', 'uenig', 'ikke_interessert'];

export type TrialStanceRecord = {
  issueId: string;
  stance: IssueStance;
  savedAt: string;
};

function isIssueStance(value: unknown): value is IssueStance {
  return typeof value === 'string' && (VALID_STANCES as readonly string[]).includes(value);
}

function parseRecord(raw: unknown): TrialStanceRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const issueId = typeof row.issueId === 'string' ? row.issueId.trim() : '';
  if (!issueId) return null;
  if (!isIssueStance(row.stance)) return null;
  const savedAt = typeof row.savedAt === 'string' ? row.savedAt : new Date().toISOString();
  return { issueId, stance: row.stance, savedAt };
}

export function readTrialStanceRecord(): TrialStanceRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TRIAL_STANCE_STORAGE_KEY);
    if (!raw) return null;
    return parseRecord(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function readTrialStanceForIssue(issueId: string): IssueStance | null {
  const record = readTrialStanceRecord();
  if (!record || record.issueId !== issueId) return null;
  return record.stance;
}

export function writeTrialStance(issueId: string, stance: IssueStance): void {
  if (typeof window === 'undefined') return;
  const record: TrialStanceRecord = {
    issueId: issueId.trim(),
    stance,
    savedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(TRIAL_STANCE_STORAGE_KEY, JSON.stringify(record));
}

export function clearTrialStance(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TRIAL_STANCE_STORAGE_KEY);
}