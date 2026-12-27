/** n8n-mapper som aldri skal eksponeres i fm-admin (server-side filter). */
export const N8N_EXCLUDED_FOLDER_NAMES = ['personlig', 'frid iks'] as const;

export const N8N_EXCLUDED_TAG_NAMES = ['personlig', 'frid iks'] as const;

export function normalizeN8nLabel(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase('nb-NO');
}

export function isN8nFolderExcluded(folderName: string | null | undefined): boolean {
  const normalized = normalizeN8nLabel(folderName);
  if (!normalized) return false;
  return N8N_EXCLUDED_FOLDER_NAMES.some((needle) => normalized === needle);
}

export function isN8nTagExcluded(tags: Array<{ name?: string }> | null | undefined): boolean {
  if (!tags?.length) return false;
  return tags.some((tag) => {
    const name = normalizeN8nLabel(tag.name);
    return N8N_EXCLUDED_TAG_NAMES.some((needle) => name === needle);
  });
}

export function isN8nWorkflowExcluded(args: {
  folderName: string | null;
  tags: Array<{ name?: string }> | null | undefined;
}): boolean {
  return isN8nFolderExcluded(args.folderName) || isN8nTagExcluded(args.tags);
}