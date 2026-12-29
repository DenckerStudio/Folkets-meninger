/** Normalisert saksnøkkel for gruppering av blogg- og Stortinget-kilder. */

export function resolveSomeCaseKey(input: {
  relatedKind: string | null;
  relatedId: string | null;
  issueId?: string | null;
}): string | null {
  const issue = input.issueId?.trim();
  if (issue && /^\d{4,}$/.test(issue)) {
    return `sak:${issue}`;
  }
  const kind = input.relatedKind?.trim() ?? '';
  const id = input.relatedId?.trim() ?? '';
  if (!id) return null;
  if (kind === 'sak' && /^\d{4,}$/.test(id)) {
    return `sak:${id}`;
  }
  if (kind === 'blog') {
    return `blog:${id.toLowerCase()}`;
  }
  return `${kind || 'other'}:${id.toLowerCase()}`;
}

export function channelFromGenerationFingerprint(fingerprint: string | null): string | null {
  if (!fingerprint?.trim()) return null;
  const parts = fingerprint.trim().split(':');
  const last = parts[parts.length - 1];
  if (last === 'x' || last === 'bluesky' || last === 'facebook' || last === 'linkedin') {
    return last;
  }
  return null;
}