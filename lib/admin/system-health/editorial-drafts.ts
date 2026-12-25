import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import type { SystemHealthEditorialDrafts } from '@/lib/admin/system-health/types';

export async function loadSystemHealthEditorialDrafts(): Promise<SystemHealthEditorialDrafts> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'not_configured' };
  }

  try {
    const items = await fetchEditorialQueueItems({
      includeExpiredBlog: false,
      includeAvvistBlog: false,
    });
    const pendingCount = items.filter(
      (item) => item.status !== 'utløpt' && item.status !== 'avvist',
    ).length;

    return {
      status: 'ready',
      href: adminHubRoutes.innhold.redaksjonspult,
      pendingCount,
      cmsConfigured: isCmsConfigured(),
    };
  } catch {
    return { status: 'unavailable' };
  }
}