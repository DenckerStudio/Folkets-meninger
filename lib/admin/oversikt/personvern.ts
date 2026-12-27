import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  isPersonvernDeadlineApproaching,
  isPersonvernResponseOverdue,
  personvernDaysUntilDeadline,
  personvernResponseDeadlineLabel,
} from '@/lib/admin/site-feedback/personvern-deadline';
import type { AdminOversiktPersonvernAlert } from '@/lib/admin/oversikt/types';
import { getServiceSupabase } from '@/lib/supabase';

const PERSONVERN_INBOX_HREF = `${adminHubRoutes.innhold.innspill}?category=personvern&status=ny`;

export async function loadAdminOversiktPersonvernAlerts(): Promise<{
  status: 'ready' | 'unavailable';
  alerts: AdminOversiktPersonvernAlert[];
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'unavailable', alerts: [] };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('site_feedback')
    .select('id, created_at, status')
    .eq('category', 'personvern')
    .in('status', ['ny', 'lest'])
    .order('created_at', { ascending: true })
    .limit(40);

  if (error) {
    logPostgrestError('[admin/oversikt] personvern', error);
    return { status: 'unavailable', alerts: [] };
  }

  const now = new Date();
  const alerts: AdminOversiktPersonvernAlert[] = [];

  for (const row of data ?? []) {
    const id = typeof row.id === 'string' ? row.id : '';
    const createdAt = typeof row.created_at === 'string' ? row.created_at : '';
    const status = row.status;
    if (!id || !createdAt) continue;

    const answered = status === 'besvart';
    const overdue = isPersonvernResponseOverdue(createdAt, now, answered);
    const approaching = isPersonvernDeadlineApproaching(createdAt, now, answered);
    if (!overdue && !approaching) continue;

    const daysUntilDeadline = personvernDaysUntilDeadline(createdAt, now);
    if (daysUntilDeadline === null) continue;

    alerts.push({
      id,
      createdAt,
      deadlineLabel: personvernResponseDeadlineLabel(createdAt),
      daysUntilDeadline,
      overdue,
      href: `${PERSONVERN_INBOX_HREF}&highlight=${encodeURIComponent(id)}`,
    });
  }

  return { status: 'ready', alerts };
}