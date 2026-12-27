import { adminHubRoutes } from '@/lib/admin/hub-routes';

const MAX_SNIPPET_CHARS = 400;

export function adminCommandHindsightMemoryHref(args: {
  memoryId: string;
  text: string;
  documentId?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set('verktoy', 'ai-minne');
  params.set('minne', args.memoryId.trim());
  const snippet = args.text.trim().slice(0, MAX_SNIPPET_CHARS);
  if (snippet) params.set('minneUtdrag', snippet);
  const doc = args.documentId?.trim();
  if (doc) params.set('minneDokument', doc);
  return `${adminHubRoutes.data.research}?${params.toString()}`;
}