const archived = new Map<
  string,
  { reason: string; title: string; autoArchived: boolean; archivedAt: string }
>();

export function e2eArchiveGodkjenningItem(input: {
  itemKey: string;
  reason: string;
  title?: string;
  autoArchived?: boolean;
}): void {
  archived.set(input.itemKey, {
    reason: input.reason,
    title: input.title?.trim() || input.itemKey,
    autoArchived: input.autoArchived === true,
    archivedAt: new Date().toISOString(),
  });
}

export function e2eRestoreGodkjenningItem(itemKey: string): boolean {
  return archived.delete(itemKey);
}

export function e2eIsGodkjenningItemArchived(itemKey: string): boolean {
  return archived.has(itemKey);
}

export function e2eListGodkjenningArchived(): Array<{
  itemKey: string;
  reason: string;
  title: string;
  autoArchived: boolean;
  archivedAt: string;
}> {
  return [...archived.entries()].map(([itemKey, row]) => ({ itemKey, ...row }));
}

export function resetGodkjenningE2eArchiveStore(): void {
  archived.clear();
}