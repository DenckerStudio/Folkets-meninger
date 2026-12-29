import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { resolveSomeCaseKey } from '@/lib/admin/publishing-studio/some-motor/case-key';
import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { isPublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';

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

export function groupSomeDraftsIntoCaseSuggestions(drafts: SomeDraftRow[]): SomeCaseSuggestion[] {
  const groups = new Map<string, SomeDraftRow[]>();
  for (const draft of drafts) {
    const caseKey =
      draft.caseKey?.trim() ??
      resolveSomeCaseKey({
        relatedKind: draft.relatedKind,
        relatedId: draft.relatedId,
      }) ??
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
    const gate = sorted[0]?.qualityGate as { ok?: boolean; reasons?: string[] } | undefined;
    const reasons = Array.isArray(gate?.reasons) ? gate.reasons : [];
    const threadLen = sorted[0]?.threadParts?.length ?? 0;
    suggestions.push({
      caseKey,
      relatedTitle: sorted[0]?.relatedTitle ?? null,
      relatedKind: sorted[0]?.relatedKind ?? null,
      relatedId: sorted[0]?.relatedId ?? null,
      draftsByChannel,
      qualityOk: gate?.ok !== false && reasons.length === 0,
      qualityReasons: reasons,
      threadPartsCount: threadLen,
      updatedAt: sorted[0]?.updatedAt ?? '',
    });
  }

  return suggestions.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}