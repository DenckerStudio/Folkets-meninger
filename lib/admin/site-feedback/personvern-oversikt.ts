import 'server-only';

import { adminHubRoutes } from '@/lib/admin/hub-routes';
import {
  isPersonvernResponseOverdue,
  personvernResponseDeadlineDayNumber,
} from '@/lib/admin/site-feedback/personvern-deadline';
import { osloCalendarDayNumber } from '@/lib/format/date';
import { getServiceSupabase } from '@/lib/supabase';

export type PersonvernOversiktAlert = {
  urgentCount: number;
  overdueCount: number;
  nearingCount: number;
  henvendelserUrl: string;
};

const NEARING_DEADLINE_DAYS = 7;

function isNearingDeadline(createdAt: string, now: Date): boolean {
  const deadlineDay = personvernResponseDeadlineDayNumber(createdAt);
  if (deadlineDay === null) return false;
  const nowDay = osloCalendarDayNumber(now);
  if (nowDay > deadlineDay) return false;
  return deadlineDay - nowDay <= NEARING_DEADLINE_DAYS;
}

/** Uløste personvernhenvendelser som er forfalt eller nær frist. */
export async function getPersonvernOversiktAlert(
  now: Date = new Date(),
): Promise<PersonvernOversiktAlert | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return null;
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('site_feedback')
    .select('id, created_at, status')
    .eq('category', 'personvern')
    .neq('status', 'besvart')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error || !data?.length) {
    return null;
  }

  let overdueCount = 0;
  let nearingCount = 0;

  for (const row of data) {
    const createdAt = String(row.created_at ?? '');
    if (!createdAt) continue;
    if (isPersonvernResponseOverdue(createdAt, now, false)) {
      overdueCount += 1;
    } else if (isNearingDeadline(createdAt, now)) {
      nearingCount += 1;
    }
  }

  const urgentCount = overdueCount + nearingCount;
  if (urgentCount === 0) {
    return null;
  }

  return {
    urgentCount,
    overdueCount,
    nearingCount,
    henvendelserUrl: `${adminHubRoutes.innhold.henvendelser}?fane=innspill`,
  };
}