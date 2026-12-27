export type PendingSavedClose = {
  draftKey: string;
};

/**
 * When the panel unmounts or the user opens another draft before the delayed
 * close runs, we must not call `onSaved` (which closes the review pane).
 * Optionally refresh the queue once if a close was still pending.
 */
export function abandonPendingSavedClose(
  pending: PendingSavedClose | null,
): { pending: null; shouldRefreshQueue: boolean } {
  if (!pending) {
    return { pending: null, shouldRefreshQueue: false };
  }
  return { pending: null, shouldRefreshQueue: true };
}