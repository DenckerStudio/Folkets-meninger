import { subtractNewsletterItemsByIdentity } from '@/lib/admin/publishing-studio/newsletter-items-raw';
import type {
  HoldingSnapshotForIngest,
  NewsletterDraftRepo,
} from '@/lib/admin/publishing-studio/newsletter-draft-repo';

export function buildHoldingSettlePatch(args: {
  currentItemsRaw: unknown;
  snapshotItemsRaw: unknown;
  previousReceipt: Record<string, unknown>;
  weeklyDraftId: string;
}): Record<string, unknown> {
  const remainder = subtractNewsletterItemsByIdentity(
    args.currentItemsRaw,
    args.snapshotItemsRaw,
  );

  if (remainder.length === 0) {
    return {
      workflow_status: 'avvist',
      items: [],
      internal_fact_receipt: {
        ...args.previousReceipt,
        consumedByWeeklyIngest: args.weeklyDraftId,
        consumedAt: new Date().toISOString(),
      },
    };
  }

  return {
    items: remainder,
  };
}

export async function settleHoldingAfterWeeklyWrite(
  repo: NewsletterDraftRepo,
  snapshot: HoldingSnapshotForIngest,
  weeklyDraftId: string,
): Promise<{ ok: boolean; error?: string }> {
  const firstPatch = buildHoldingSettlePatch({
    currentItemsRaw: snapshot.itemsRaw,
    snapshotItemsRaw: snapshot.itemsRaw,
    previousReceipt: snapshot.internalFactReceipt,
    weeklyDraftId,
  });

  const first = await repo.updateIfUnchanged({
    id: snapshot.id,
    expectedUpdatedAt: snapshot.updatedAt,
    expectedWorkflowStatus: snapshot.workflowStatus,
    patch: firstPatch,
    actorUserId: null,
  });

  if (first.ok) return { ok: true };

  if (!first.conflict) {
    return { ok: false, error: first.error ?? 'Kunne ikke oppdatere holding.' };
  }

  const reloaded = await repo.findById(snapshot.id);
  if (reloaded.row) {
    const parsed = repo.parseRow(reloaded.row);
    const conflictPatch = buildHoldingSettlePatch({
      currentItemsRaw: reloaded.row.items,
      snapshotItemsRaw: snapshot.itemsRaw,
      previousReceipt: { ...parsed.internalFactReceipt },
      weeklyDraftId,
    });

    const second = await repo.updateIfUnchanged({
      id: reloaded.row.id,
      expectedUpdatedAt: reloaded.row.updated_at,
      expectedWorkflowStatus: reloaded.row.workflow_status,
      patch: conflictPatch,
      actorUserId: null,
    });

    if (second.ok) return { ok: true };
    return {
      ok: false,
      error: second.error ?? 'Holding konflikt etter ny lesing.',
    };
  }

  return { ok: false, error: 'Fant ikke holding etter konflikt.' };
}