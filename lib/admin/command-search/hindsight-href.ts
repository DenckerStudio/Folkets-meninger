import { adminHubRoutes } from '@/lib/admin/hub-routes';

/** Kun minne-ID i URL — innhold lastes server-side i admin. */
export function adminCommandHindsightMemoryHref(memoryId: string): string {
  const params = new URLSearchParams();
  params.set('verktoy', 'ai-minne');
  params.set('minne', memoryId.trim());
  return `${adminHubRoutes.data.research}?${params.toString()}`;
}