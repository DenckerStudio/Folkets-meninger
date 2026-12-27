import { NextResponse } from 'next/server';
import { getSaker } from '@/lib/stortinget';
import { getServiceSupabase } from '@/lib/supabase';
import { createNotification } from '@/lib/notifications';
import { cronAuthResponse, verifyCronAuth } from '@/lib/cron-auth';
import { buildCategoryAlertBody } from '@/lib/notifications/enrichment';
import { capLastSeenMs, isCaseFinished, isCaseOlderThan, DEFAULT_MAX_CASE_AGE_DAYS } from '@/lib/notifications/filters';
import { getUserSubscription } from '@/lib/stemme-plus/service';
import { hasFullNotificationEntitlements } from '@/lib/stemme-plus/gates';

export const dynamic = 'force-dynamic';

async function getLastSeenDateIso(): Promise<string | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .schema('private')
    .from('app_settings')
    .select('value')
    .eq('key', 'categories_last_seen_date_iso')
    .maybeSingle();
  if (error) return null;
  return data?.value ?? null;
}

async function setLastSeenDateIso(value: string) {
  const service = getServiceSupabase();
  await service
    .schema('private')
    .from('app_settings')
    .upsert({ key: 'categories_last_seen_date_iso', value }, { onConflict: 'key' });
}

export async function GET(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  try {
    const origin = new URL(request.url).origin;
    const lastSeen = await getLastSeenDateIso();
    // Missing/ancient last-seen must never replay every historical case: cap to the last 30 days.
    const lastSeenMs = capLastSeenMs(lastSeen ? new Date(lastSeen).getTime() : null);

    const issues = await getSaker();
    const fresh = issues.filter((i) => new Date(i.date).getTime() > lastSeenMs);
    // Global old-case rule at the source: never notify about ferdigbehandlet or >30-day-old cases.
    const notifiable = fresh.filter(
      (i) =>
        !isCaseFinished({ status: i.status }) &&
        !isCaseOlderThan({ date: i.date }, DEFAULT_MAX_CASE_AGE_DAYS),
    );

    if (fresh.length === 0) {
      return NextResponse.json({ ok: true, newIssues: 0 });
    }

    const service = getServiceSupabase();

    const categories = [...new Set(notifiable.map((i) => i.category).filter(Boolean))];
    const { data: subs } = await service
      .from('notification_category_subscriptions')
      .select('user_id,category')
      .in('category', categories);

    const byCategory = new Map<string, Set<string>>();
    for (const s of subs || []) {
      if (!byCategory.has(s.category)) byCategory.set(s.category, new Set());
      byCategory.get(s.category)!.add(s.user_id);
    }

    let created = 0;
    let failed = 0;
    for (const issue of notifiable) {
      const userIds = byCategory.get(issue.category);
      if (!userIds || userIds.size === 0) continue;

      const results = await Promise.all(
        [...userIds].map(async (userId) => {
          const subscription = await getUserSubscription(userId);
          const richAlerts = hasFullNotificationEntitlements(subscription);
          return createNotification({
            userId,
            type: 'new_case_in_category',
            channel: 'categories',
            title: `Ny sak i ${issue.category}`,
            body: buildCategoryAlertBody(
              { title: issue.title, category: issue.category, status: issue.status },
              richAlerts,
            ),
            url: `/dashboard/sak/${issue.id}`,
            data: {
              issueId: issue.id,
              category: issue.category,
              status: issue.status,
              date: issue.date,
              stemmePlus: richAlerts,
            },
            origin,
          });
        }),
      );

      for (const result of results) {
        if (result.ok) created += 1;
        else failed += 1;
      }
    }

    const maxDate = fresh
      .map((i) => new Date(i.date).getTime())
      .reduce((a, b) => Math.max(a, b), lastSeenMs);
    await setLastSeenDateIso(new Date(maxDate).toISOString());

    return NextResponse.json({ ok: true, newIssues: fresh.length, notificationsCreated: created, notificationsFailed: failed });
  } catch (e) {
    console.error('Cron categories error', e);
    return NextResponse.json({ error: 'Cron error' }, { status: 500 });
  }
}
