import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { isSomeQualityGatePassed, qualityGateReasons } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { isPublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { mirrorBodyTextFromThreadParts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

export type SomeCaseSuggestion = {
  caseKey: string;
  relatedTitle: string | null;
  relatedKind: SomeDraftRow['relatedKind'];
  relatedId: string | null;
  draftsByChannel: Partial<Record<PublishingStudioUiSomeChannel, SomeDraftRow>>;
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
    const sorted = [...rows].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const draftsByChannel: Partial<Record<PublishingStudioUiSomeChannel, SomeDraftRow>> = {};
    for (const row of sorted) {
      if (isPublishingStudioUiSomeChannel(row.channel) && !draftsByChannel[row.channel]) {
        draftsByChannel[row.channel] = row;
      }
    }
    const gate = sorted[0]?.qualityGate ?? {};
    const qualityOk = isSomeQualityGatePassed(gate);
    const reasons = qualityOk ? [] : qualityGateReasons(gate);
    const threadLen = sorted[0]?.threadParts?.length ?? 0;
    suggestions.push({
      caseKey,
      relatedTitle: sorted[0]?.relatedTitle ?? null,
      relatedKind: sorted[0]?.relatedKind ?? null,
      relatedId: sorted[0]?.relatedId ?? null,
      draftsByChannel,
      qualityOk,
      qualityReasons: reasons,
      threadPartsCount: threadLen,
      updatedAt: sorted[0]?.updatedAt ?? '',
    });
  }

  return suggestions
    .filter((s) => !someCaseSuggestionIsEmpty(s))
    .sort((a, b) => {
      if (a.qualityOk !== b.qualityOk) return a.qualityOk ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
}