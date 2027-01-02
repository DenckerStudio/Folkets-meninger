import type { PublishingWorkflowStatus } from './draft-state';

type DraftEntry = { id: string; workflowStatus: PublishingWorkflowStatus };
const DRAFT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Null means normal entry; empty means an explicit invalid/ambiguous link, never select a fallback. */
export function readStudioDraftTarget(value: string | string[] | undefined): string | null {
  if (value === undefined) return null;
  if (Array.isArray(value) && value.length !== 1) return '';
  const trimmed = (Array.isArray(value) ? value[0] : value).trim();
  return DRAFT_ID.test(trimmed) ? trimmed.toLowerCase() : '';
}

function canOpenExactDraft(draft: DraftEntry, target: string): boolean {
  return draft.id === target && draft.workflowStatus !== 'avvist' && draft.workflowStatus !== 'arkivert';
}

/** Keep ordinary entry behavior, but explicit links never select a different first row. */
export function pickStudioDraftId(drafts: readonly DraftEntry[], target: string | null): string | null {
  if (target === null) return drafts[0]?.id ?? null;
  return DRAFT_ID.test(target) && drafts.some(draft => canOpenExactDraft(draft, target)) ? target : null;
}

/** At most one existing admin-authorized exact lookup when a valid row is outside the list cap. */
export async function includeStudioDraftTarget<T extends DraftEntry>(
  drafts: T[],
  target: string | null,
  lookup: (id: string) => Promise<{ draft: T | null }>,
): Promise<T[]> {
  if (!target || !DRAFT_ID.test(target) || drafts.some(draft => draft.id === target)) return drafts;
  try {
    const { draft } = await lookup(target);
    if (draft && canOpenExactDraft(draft, target)) return [...drafts, draft];
  } catch {
    // Unavailable, not proven deleted. The editor must show no selection.
  }
  return drafts;
}

/** Reset an editor only when navigation targets a particular draft (including invalid links). */
export function studioDraftEntryKey(tab: string, target: string | null, available: boolean): string {
  return target === null ? 'studio' : `${tab}:${target}:${available ? 'loaded' : 'unavailable'}`;
}
