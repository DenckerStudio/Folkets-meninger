import {
  isSomeQualityGateExplicitlyFailed,
  isSomeQualityGatePassed,
} from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

export type WeakDraftReason = 'empty_body' | 'quality_gate' | 'duplicate';

export type WeakDraftClassification = {
  weak: boolean;
  reasons: WeakDraftReason[];
};

export type SomeDraftWeakInput = {
  bodyText: string;
  channel: string;
  relatedId: string | null;
  qualityGate: Record<string, unknown>;
};

function isEmptyBody(text: string | null | undefined): boolean {
  return !text?.trim();
}

export function classifySomeDraftWeak(draft: SomeDraftWeakInput): WeakDraftClassification {
  const reasons: WeakDraftReason[] = [];
  if (isEmptyBody(draft.bodyText)) reasons.push('empty_body');
  if (isSomeQualityGateExplicitlyFailed(draft.qualityGate)) reasons.push('quality_gate');
  return { weak: reasons.length > 0, reasons };
}

export function classifyEditorialQueueItemWeak(item: EditorialQueueItem): WeakDraftClassification {
  const reasons: WeakDraftReason[] = [];
  if (
    (item.contentType === 'some-utkast' || item.contentType === 'nyhetsbrev-utkast') &&
    isEmptyBody(item.ingress) &&
    isEmptyBody(item.title)
  ) {
    reasons.push('empty_body');
  }
  if (
    (item.contentType === 'blogginnlegg' || item.contentType === 'om-folkets-meninger') &&
    isEmptyBody(item.ingress) &&
    item.title.trim().length < 4
  ) {
    reasons.push('empty_body');
  }
  return { weak: reasons.length > 0, reasons };
}

/** Behold ett utkast per sak+kanal med best score; markér resten som svake duplikater. */
export function markDuplicateSomeWeakDrafts<T extends SomeDraftWeakInput & { id: string }>(
  drafts: T[],
): Map<string, WeakDraftClassification> {
  const byKey = new Map<string, T[]>();
  for (const draft of drafts) {
    const related = draft.relatedId?.trim();
    if (!related) continue;
    const key = `${draft.channel}:${related}`;
    const bucket = byKey.get(key) ?? [];
    bucket.push(draft);
    byKey.set(key, bucket);
  }

  const result = new Map<string, WeakDraftClassification>();
  for (const group of byKey.values()) {
    if (group.length <= 1) continue;
    const scored = group.map((draft) => {
      const gateOk = isSomeQualityGatePassed(draft.qualityGate) ? 1 : 0;
      const len = draft.bodyText.trim().length;
      return { draft, score: gateOk * 10_000 + len };
    });
    scored.sort((a, b) => b.score - a.score);
    for (let i = 1; i < scored.length; i += 1) {
      const existing = result.get(scored[i]!.draft.id) ?? { weak: false, reasons: [] };
      result.set(scored[i]!.draft.id, {
        weak: true,
        reasons: [...existing.reasons, 'duplicate'],
      });
    }
  }
  return result;
}

export function weakDraftSectionLabel(count: number): string {
  return `Svake utkast (${count})`;
}

export function buildSomeDraftWeakClassifications(
  drafts: Array<SomeDraftWeakInput & { id: string }>,
): Map<string, WeakDraftClassification> {
  const duplicateMarks = markDuplicateSomeWeakDrafts(drafts);
  const result = new Map<string, WeakDraftClassification>();
  for (const draft of drafts) {
    const base = classifySomeDraftWeak(draft);
    const dup = duplicateMarks.get(draft.id);
    const reasons = [...new Set([...base.reasons, ...(dup?.reasons ?? [])])];
    result.set(draft.id, { weak: reasons.length > 0, reasons });
  }
  return result;
}

export function partitionWeakEditorialQueueItems(
  items: EditorialQueueItem[],
  options?: { someWeakByContentId?: Map<string, WeakDraftClassification> },
): {
  strong: EditorialQueueItem[];
  weak: EditorialQueueItem[];
} {
  const strong: EditorialQueueItem[] = [];
  const weak: EditorialQueueItem[] = [];
  for (const item of items) {
    if (item.contentType === 'some-utkast') {
      const someClass = options?.someWeakByContentId?.get(item.contentId);
      if (someClass?.weak) {
        weak.push(item);
        continue;
      }
    }
    const classification = classifyEditorialQueueItemWeak(item);
    if (classification.weak) weak.push(item);
    else strong.push(item);
  }
  return { strong, weak };
}