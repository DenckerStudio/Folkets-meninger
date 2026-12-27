export type EditorialQueueErrorLatch = {
  batchErrorActive: boolean;
};

export function queueLoadShouldClearError(
  options: { preserveError?: boolean } | undefined,
  latch: EditorialQueueErrorLatch,
): boolean {
  if (options?.preserveError || latch.batchErrorActive) {
    return false;
  }
  return true;
}