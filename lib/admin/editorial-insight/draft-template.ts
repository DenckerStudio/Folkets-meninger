import type { EditorialInsightDraftPrefill } from '@/lib/admin/editorial-insight/types';

export function formatEditorialInsightDraftTemplate(prefill: EditorialInsightDraftPrefill): string {
  return [
    `# ${prefill.title}`,
    '',
    `Slug-forslag: ${prefill.slug}`,
    '',
    prefill.body_md,
    '',
    '---',
    `Kildehendelse: ${prefill.source_event}`,
    `Merknad: ${prefill.review_note}`,
  ].join('\n');
}