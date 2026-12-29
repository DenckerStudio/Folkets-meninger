import {
  someCaseSuggestionDisplayTitle,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import { resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { isPublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';

/** Rad som lagres av `app/api/ops/publishing-studio/trial-selection/route.ts`. */
export type StoredTrialPickRow = {
  pick_date: string;
  case_key: string | null;
  draft_ids: string[] | null;
  channels: string[] | null;
  reason: string;
  score: unknown;
};

export type ExpandedTrialPickItem = {
  pickDate: string;
  pickCaseKey: string | null;
  title: string;
  reasonText: string;
  channels: string[];
  selectedCountLabel: string | null;
  suggestion: SomeCaseSuggestion | undefined;
};

export function splitStoredTrialPickCaseKeys(caseKey: string | null): string[] {
  if (!caseKey?.trim()) return [];
  return caseKey
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function parseTrialPickReasonForCase(reason: string, caseKey: string): string {
  const key = caseKey.trim();
  if (!key) return reason.trim();
  for (const line of reason.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const prefix = `${key}:`;
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length).trim();
    }
  }
  return '';
}

export function formatTrialPickScoreLabel(score: unknown): string | null {
  if (score === null || score === undefined) return null;
  if (typeof score === 'object' && score !== null && 'selectedCount' in score) {
    const n = (score as { selectedCount: unknown }).selectedCount;
    if (typeof n === 'number' && Number.isFinite(n)) {
      return `${n} valgte saker`;
    }
  }
  return null;
}

function issueIdFromCaseKey(caseKey: string): string | null {
  const match = /^sak:(\d+)$/.exec(caseKey.trim());
  return match?.[1] ?? null;
}

export function findSuggestionForTrialPick(
  caseKeyFromPick: string,
  rowDraftIds: readonly string[],
  suggestions: readonly SomeCaseSuggestion[],
): SomeCaseSuggestion | undefined {
  const pickKey = caseKeyFromPick.trim();
  if (!pickKey) return undefined;

  const exact = suggestions.find((s) => s.caseKey === pickKey);
  if (exact) return exact;

  const pickIssueId = issueIdFromCaseKey(pickKey);
  if (pickIssueId) {
    const byIssue = suggestions.find((s) => s.relatedId === pickIssueId);
    if (byIssue) return byIssue;
  }

  for (const suggestion of suggestions) {
    for (const draft of Object.values(suggestion.draftsByChannel)) {
      if (!draft) continue;
      if (draft.caseKey?.trim() === pickKey) return suggestion;
      const canonical = resolveCanonicalCaseKey(draft);
      if (canonical === pickKey) return suggestion;
    }
  }

  for (const id of rowDraftIds) {
    for (const suggestion of suggestions) {
      const draft = Object.values(suggestion.draftsByChannel).find((d) => d?.id === id);
      if (!draft) continue;
      if (draft.caseKey?.trim() === pickKey) return suggestion;
      const canonical = resolveCanonicalCaseKey(draft);
      if (canonical === pickKey) return suggestion;
      if (pickIssueId && suggestion.relatedId === pickIssueId) return suggestion;
    }
  }

  return undefined;
}

export function readableTitleForCaseKey(
  caseKey: string,
  suggestions: readonly SomeCaseSuggestion[],
): string {
  const suggestion = findSuggestionForTrialPick(caseKey, [], suggestions);
  if (suggestion) return someCaseSuggestionDisplayTitle(suggestion);
  const issueId = issueIdFromCaseKey(caseKey);
  if (issueId) return `Stortingssak ${issueId}`;
  return 'SoMe-utkast uten tittel';
}

function channelsForPick(
  suggestion: SomeCaseSuggestion | undefined,
  rowDraftIds: readonly string[],
  fallback: string[] | null,
): string[] {
  if (!suggestion) return fallback ?? [];
  const channels: string[] = [];
  for (const ch of Object.keys(suggestion.draftsByChannel)) {
    if (!isPublishingStudioUiSomeChannel(ch)) continue;
    const draft = suggestion.draftsByChannel[ch];
    if (draft && rowDraftIds.includes(draft.id)) channels.push(ch);
  }
  return channels.length > 0 ? channels : (fallback ?? []);
}

export function expandStoredTrialPicksForDisplay(
  rows: readonly StoredTrialPickRow[],
  suggestions: readonly SomeCaseSuggestion[],
): ExpandedTrialPickItem[] {
  const out: ExpandedTrialPickItem[] = [];
  for (const row of rows) {
    const keys = splitStoredTrialPickCaseKeys(row.case_key);
    const draftIds = (row.draft_ids ?? []).map(String);
    const scoreLabel = formatTrialPickScoreLabel(row.score);

    if (keys.length === 0) {
      out.push({
        pickDate: row.pick_date,
        pickCaseKey: null,
        title: 'Ingen utvalg',
        reasonText: row.reason.trim() || 'Ingen begrunnelse logget.',
        channels: row.channels ?? [],
        selectedCountLabel: scoreLabel,
        suggestion: undefined,
      });
      continue;
    }

    keys.forEach((key, index) => {
      const suggestion = findSuggestionForTrialPick(key, draftIds, suggestions);
      const reasonFromLine = parseTrialPickReasonForCase(row.reason, key);
      const reasonText =
        reasonFromLine ||
        (keys.length === 1 && !row.reason.includes(':')
          ? row.reason.trim()
          : 'Ingen begrunnelse logget.');

      out.push({
        pickDate: row.pick_date,
        pickCaseKey: key,
        title: suggestion
          ? someCaseSuggestionDisplayTitle(suggestion)
          : readableTitleForCaseKey(key, suggestions),
        reasonText,
        channels: channelsForPick(suggestion, draftIds, row.channels),
        selectedCountLabel: index === 0 ? scoreLabel : null,
        suggestion,
      });
    });
  }
  return out;
}

export function readableTitleForPublishJobCaseKey(
  caseKey: string,
  suggestions: readonly SomeCaseSuggestion[],
): string {
  return readableTitleForCaseKey(caseKey, suggestions);
}