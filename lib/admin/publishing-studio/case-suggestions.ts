import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import {
  isSomeQualityGateExplicitlyFailed,
  isSomeQualityGatePassed,
  isSomeQualityGateUnknown,
  qualityGateReasons,
} from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import {
  PUBLISHING_SOME_CHANNELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { mirrorBodyTextFromThreadParts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

export type SomeCaseSuggestion = {
  caseKey: string;
  relatedTitle: string | null;
  relatedKind: SomeDraftRow['relatedKind'];
  relatedId: string | null;
  draftsByChannel: Partial<Record<PublishingSomeChannel, SomeDraftRow>>;
  qualityOk: boolean;
  qualityReasons: string[];
  threadPartsCount: number;
  updatedAt: string;
};

const PLACEHOLDER_BODY_RE = /^Trådtekst genereres/i;

export function draftHasSubstantivePublishText(row: SomeDraftRow): boolean {
  const combined =
    mirrorBodyTextFromThreadParts(row.threadParts ?? []) || row.bodyText.replace(/\s+/g, ' ').trim();
  if (!combined || PLACEHOLDER_BODY_RE.test(combined)) return false;
  return combined.length >= 12;
}

export function draftCanonicalPreferenceScore(draft: SomeDraftRow): number {
  let score = 0;
  if (draftHasSubstantivePublishText(draft)) score += 1_000;
  if (isSomeQualityGatePassed(draft.qualityGate)) score += 100;
  else if (isSomeQualityGateUnknown(draft.qualityGate)) score += 50;
  return score;
}

/** Substantive + unknown gate, newer than passed older peer — treat as valid primary. */
function newerSubstantiveUnknownBeatsPassedOlder(
  candidate: SomeDraftRow,
  other: SomeDraftRow,
): boolean {
  return (
    draftHasSubstantivePublishText(candidate) &&
    isSomeQualityGateUnknown(candidate.qualityGate) &&
    isSomeQualityGatePassed(other.qualityGate) &&
    Date.parse(candidate.updatedAt) > Date.parse(other.updatedAt)
  );
}

/** Higher score wins; tie-breaker is newest updatedAt. */
export function compareDraftCanonicalPreference(a: SomeDraftRow, b: SomeDraftRow): number {
  if (newerSubstantiveUnknownBeatsPassedOlder(a, b)) return -1;
  if (newerSubstantiveUnknownBeatsPassedOlder(b, a)) return 1;
  const scoreDiff = draftCanonicalPreferenceScore(b) - draftCanonicalPreferenceScore(a);
  if (scoreDiff !== 0) return scoreDiff;
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
}

export function pickBestDraftAmong(candidates: SomeDraftRow[]): SomeDraftRow | null {
  if (candidates.length === 0) return null;
  return [...candidates].sort(compareDraftCanonicalPreference)[0] ?? null;
}

export function someCaseSuggestionIsEmpty(suggestion: SomeCaseSuggestion): boolean {
  const drafts = Object.values(suggestion.draftsByChannel).filter(
    (d): d is SomeDraftRow => Boolean(d),
  );
  if (drafts.length === 0) return true;
  const hasTitle = Boolean(suggestion.relatedTitle?.trim());
  const hasSubstance = drafts.some(draftHasSubstantivePublishText);
  return !hasTitle && !hasSubstance;
}

/** Lesbar tittel for admin — aldri vis interne `draft:<uuid>`-nøkler. */
export function someCaseSuggestionDisplayTitle(suggestion: SomeCaseSuggestion): string {
  const title = suggestion.relatedTitle?.trim();
  if (title) return title;
  if (suggestion.relatedKind === 'sak' && suggestion.relatedId?.trim()) {
    return `Stortingssak ${suggestion.relatedId.trim()}`;
  }
  if (suggestion.relatedKind === 'blog' && suggestion.relatedId?.trim()) {
    return `Blogg: ${suggestion.relatedId.trim()}`;
  }
  if (suggestion.relatedKind === 'ord_vs_handling' && suggestion.relatedId?.trim()) {
    return `Ord vs. handling: ${suggestion.relatedId.trim()}`;
  }
  return 'SoMe-utkast uten tittel';
}

export function groupSomeDraftsIntoCaseSuggestions(drafts: SomeDraftRow[]): SomeCaseSuggestion[] {
  const groups = new Map<string, SomeDraftRow[]>();
  for (const draft of drafts) {
    const caseKey =
      resolveCanonicalCaseKey(draft) ??
      draft.caseKey?.trim() ??
      `draft:${draft.id}`;
    const list = groups.get(caseKey) ?? [];
    list.push(draft);
    groups.set(caseKey, list);
  }

  const suggestions: SomeCaseSuggestion[] = [];
  for (const [caseKey, rows] of groups) {
    const sorted = [...rows].sort(compareDraftCanonicalPreference);
    const anchor = sorted[0];
    const draftsByChannel: Partial<Record<PublishingSomeChannel, SomeDraftRow>> = {};
    for (const channel of PUBLISHING_SOME_CHANNELS) {
      const pool = rows.filter((row) => row.channel === channel);
      const best = pickBestDraftAmong(pool);
      if (best) draftsByChannel[channel] = best;
    }
    const channelDrafts = Object.values(draftsByChannel).filter((d): d is SomeDraftRow => Boolean(d));
    const qualityOk =
      channelDrafts.length === 0
        ? false
        : channelDrafts.every(
            (d) => isSomeQualityGatePassed(d.qualityGate) || !isSomeQualityGateExplicitlyFailed(d.qualityGate),
          );
    const reasons = qualityOk
      ? []
      : qualityGateReasons(
          channelDrafts.find((d) => isSomeQualityGateExplicitlyFailed(d.qualityGate))?.qualityGate ?? {},
        );
    const threadLen = Math.max(
      0,
      ...channelDrafts.map((d) => d.threadParts?.length ?? 0),
    );
    suggestions.push({
      caseKey,
      relatedTitle: anchor?.relatedTitle ?? null,
      relatedKind: anchor?.relatedKind ?? null,
      relatedId: anchor?.relatedId ?? null,
      draftsByChannel,
      qualityOk,
      qualityReasons: reasons,
      threadPartsCount: threadLen,
      updatedAt: anchor?.updatedAt ?? '',
    });
  }

  return suggestions
    .filter((s) => !someCaseSuggestionIsEmpty(s))
    .sort((a, b) => {
      if (a.qualityOk !== b.qualityOk) return a.qualityOk ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
}