export type ResearchBlogDraftLifecycle = 'published' | 'active' | 'expired' | 'rejected' | 'unknown';

/** Do not label an old/missing CMS response as a currently active draft. */
export function classifyResearchBlogDraftLifecycle(row: {
  cmsStatus: string;
  reviewState: string | null;
  expiredAt?: string | null;
}): ResearchBlogDraftLifecycle {
  if (row.cmsStatus === 'published') return 'published';
  if (row.reviewState === 'avvist') return 'rejected';
  if (row.cmsStatus !== 'draft') return 'unknown';
  if (row.expiredAt === null && ['ny', 'til_vurdering', 'godkjent'].includes(row.reviewState ?? '')) return 'active';
  if (typeof row.expiredAt === 'string' && row.expiredAt.trim() && Number.isFinite(Date.parse(row.expiredAt))) return 'expired';
  return 'unknown';
}

export function researchBlogDraftLifecycleLabel(lifecycle: unknown): string {
  switch (lifecycle) {
    case 'published': return 'Publisert';
    case 'active': return 'Aktivt utkast';
    case 'expired': return 'Utløpt utkast';
    case 'rejected': return 'Avvist utkast';
    default: return 'Status ukjent';
  }
}
