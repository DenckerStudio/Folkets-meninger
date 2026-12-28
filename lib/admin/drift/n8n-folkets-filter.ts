/** n8n-mapper som aldri skal eksponeres i fm-admin (server-side filter). */

export type N8nWorkflowDriftClassification = 'folkets_meninger' | 'excluded' | 'unknown';

export function normalizeN8nLabel(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase('nb-NO');
}

function containsNeedle(haystack: string, needle: string): boolean {
  return haystack.includes(needle);
}

/** Ekskluder mapper med personlig/FRID-IKS (live: «Mathias personlig workflows», «FRID-IKS test workflows (personal)»). */
export function isN8nFolderOrTagExcluded(value: string | null | undefined): boolean {
  const normalized = normalizeN8nLabel(value);
  if (!normalized) return false;
  if (containsNeedle(normalized, 'personlig') || containsNeedle(normalized, 'personal')) {
    return true;
  }
  if (containsNeedle(normalized, 'frid') && containsNeedle(normalized, 'iks')) {
    return true;
  }
  return false;
}

/** Positiv klassifisering: kun mapper/tagger som tydelig tilhører Folkets Meninger. */
export function isN8nFolketsMeningerFolderOrTag(value: string | null | undefined): boolean {
  const normalized = normalizeN8nLabel(value);
  if (!normalized) return false;
  if (isN8nFolderOrTagExcluded(normalized)) return false;
  if (normalized.includes('folkets') && normalized.includes('meninger')) return true;
  if (normalized.includes('folkets-meninger') || normalized === 'fm') return true;
  return false;
}

export function classifyN8nWorkflowForDrift(args: {
  folderName: string | null;
  hasParentFolder: boolean;
  tags: Array<{ name?: string }> | null | undefined;
  foldersLoaded: boolean;
}): N8nWorkflowDriftClassification {
  if (isN8nFolderOrTagExcluded(args.folderName)) return 'excluded';
  if (args.tags?.some((tag) => isN8nFolderOrTagExcluded(tag.name))) return 'excluded';

  if (isN8nFolketsMeningerFolderOrTag(args.folderName)) return 'folkets_meninger';
  if (args.tags?.some((tag) => isN8nFolketsMeningerFolderOrTag(tag.name))) {
    return 'folkets_meninger';
  }

  if (!args.foldersLoaded) return 'unknown';
  if (args.hasParentFolder && args.folderName == null) return 'unknown';
  return 'unknown';
}