import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { sendDigestEmail } from '@/lib/email/nodemailer';
import { isSmtpConfigured } from '@/lib/email/smtp-config';
import { cronAuthResponse, verifyCronAuth } from '@/lib/cron-auth';
import {
  buildDigestCursorUpdate,
  buildInAppDigestSummary,
  buildWeeklyOverviewDigestHtmlBlock,
  buildWeeklyOverviewDigestPlainBlock,
  isWeeklyOverviewDigestEnabled,
  mergeWeeklyOverviewIntoDigestBody,
  resolveDigestSinceIso,
  shouldSendDigestEmail,
  toAbsoluteNotificationUrl,
} from '@/lib/notifications/digest';
import { buildWeeklyOverview, type WeeklyOverview } from '@/lib/weekly-overview';
import { routes } from '@/lib/routes';
import { pickDigestChannels } from '@/lib/notifications/preferences';
import { isDigestFrequency } from '@/lib/notifications/channels';
import {
  digestV2PrefsForUser,
  snapshotEmailPrefs,
  userEligibleForDigestEmail,
} from '@/lib/notifications/email-eligibility';
import { prepareDigestForUser } from '@/lib/notifications/enrichment';
import { getUserSubscription } from '@/lib/stemme-plus/service';
import { isStemmePlusActive } from '@/lib/stemme-plus/tier';
import { NOTIFICATION_CHANNELS } from '@/lib/notifications/channels';
import {
  NOTIFICATION_PREFERENCE_COLUMNS,
  NOTIFICATION_PREFERENCE_COLUMNS_WITH_OPT_IN,
  isMissingColumnError,
} from '@/lib/notifications/filters';

export const dynamic = 'force-dynamic';

function parseFrequency(url: URL): 'daily' | 'weekly' {
  const value = url.searchParams.get('frequency');
  if (value && isDigestFrequency(value)) return value;
  return 'daily';
}

export async function GET(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const url = new URL(request.url);
  const origin = url.origin;
  const frequency = parseFrequency(url);

  // Free users without e-post opt-in get the weekly digest as ONE in-app summary.
  const smtpConfigured = isSmtpConfigured();
  if (!smtpConfigured) {
    console.warn('Cron digest: SMTP is not configured, only in-app digests for free users will run');
  }

  try {
    const service = getServiceSupabase();

    const legacyColumns = 'user_id,email_enabled,email_frequency_by_channel,last_digest_sent_at_by_channel';
    let hasV2 = true;
    let { data: prefs, error: prefsError } = await service
      .from('notification_preferences')
      .select(`${legacyColumns},${NOTIFICATION_PREFERENCE_COLUMNS_WITH_OPT_IN}`);
    if (prefsError && isMissingColumnError(prefsError)) {
      ({ data: prefs, error: prefsError } = await service
        .from('notification_preferences')
        .select(`${legacyColumns},${NOTIFICATION_PREFERENCE_COLUMNS}`));
    }
    if (prefsError && isMissingColumnError(prefsError)) {
      // v2 migration not applied yet.
      hasV2 = false;
      ({ data: prefs, error: prefsError } = await service
        .from('notification_preferences')
        .select(legacyColumns));
    }

    if (prefsError) {
      console.error('Cron digest preferences query error', prefsError);
      return NextResponse.json({ error: 'Failed to load notification preferences' }, { status: 500 });
    }

    let emailsSent = 0;
    let usersProcessed = 0;
    let skippedUsers = 0;
    let failedUsers = 0;
    let inAppDigestsCreated = 0;
    const sentAtIso = new Date().toISOString();

    let weeklyOverviewPlainBlock: string | null = null;
    let weeklyOverviewHtmlBlock: string | null = null;
    let weeklyOverview: WeeklyOverview | null = null;
    if (frequency === 'weekly') {
      try {
        weeklyOverview = await buildWeeklyOverview();
        if (isWeeklyOverviewDigestEnabled()) {
          const pageUrl = `${origin}/denne-uka`;
          weeklyOverviewPlainBlock = buildWeeklyOverviewDigestPlainBlock(weeklyOverview);
          if (weeklyOverviewPlainBlock) {
            weeklyOverviewHtmlBlock = buildWeeklyOverviewDigestHtmlBlock(pageUrl, weeklyOverview);
          }
        }
      } catch (overviewError) {
        console.error('Cron digest: weekly overview block failed', overviewError);
      }
    }

    for (const p of prefs || []) {
      const subscription = await getUserSubscription(p.user_id);
      const isSubscriber = isStemmePlusActive(subscription);
      const emailSnapshot = snapshotEmailPrefs({
        emailEnabled: (p.email_enabled as boolean | null | undefined) ?? true,
        hasV2,
        row: hasV2 ? (p as Record<string, unknown>) : null,
        emailFrequencyByChannel: (p.email_frequency_by_channel || {}) as Record<string, unknown>,
      });

      let channels: string[] = [];
      let deliverViaEmail = false;

      if (isSubscriber) {
        if (!p.email_enabled || !smtpConfigured) continue;
        deliverViaEmail = true;
        if (hasV2) {
          const v2 = digestV2PrefsForUser(p as Record<string, unknown>);
          channels = v2.channel_email && v2.frequency === frequency ? [...NOTIFICATION_CHANNELS] : [];
        } else {
          channels = pickDigestChannels(
            (p.email_frequency_by_channel || {}) as Record<string, unknown>,
            frequency,
          );
        }
      } else {
        const digestEmailAllowed = userEligibleForDigestEmail(subscription, emailSnapshot);
        if (digestEmailAllowed && p.email_enabled && smtpConfigured && hasV2) {
          const v2 = digestV2PrefsForUser(p as Record<string, unknown>);
          if (v2.channel_email && v2.frequency === frequency) {
            channels = [...NOTIFICATION_CHANNELS];
            deliverViaEmail = true;
          }
        }
        if (channels.length === 0 && frequency === 'weekly') {
          channels = [...NOTIFICATION_CHANNELS];
        }
      }

      if (channels.length === 0) continue;

      usersProcessed += 1;

      const items: Array<{
        title: string;
        body?: string | null;
        url?: string | null;
        createdAt: string;
        channel: string;
      }> = [];
      const lastDigest = (p.last_digest_sent_at_by_channel || {}) as Record<string, string>;
      let userQueryFailed = false;

      for (const channel of channels) {
        const sinceIso = resolveDigestSinceIso(lastDigest[channel]);

        const { data: notifs, error: notifsError } = await service
          .from('notifications')
          .select('title,body,url,created_at,channel')
          .eq('user_id', p.user_id)
          .eq('channel', channel)
          .gt('created_at', sinceIso)
          .order('created_at', { ascending: false })
          .limit(50);

        if (notifsError) {
          console.error('Cron digest notifications query error', {
            userId: p.user_id,
            channel,
            error: notifsError,
          });
          userQueryFailed = true;
          break;
        }

        for (const n of notifs || []) {
          items.push({
            title: n.title,
            body: n.body,
            url: toAbsoluteNotificationUrl(n.url, origin),
            createdAt: n.created_at,
            channel,
          });
        }
      }

      if (userQueryFailed) {
        failedUsers += 1;
        continue;
      }

      if (!shouldSendDigestEmail(items)) {
        skippedUsers += 1;
        continue;
      }

      if (!deliverViaEmail) {
        const summary = buildInAppDigestSummary(items, {
          url: routes.denneUka,
          overview: weeklyOverview,
        });
        const body = mergeWeeklyOverviewIntoDigestBody(summary.body, weeklyOverviewPlainBlock);
        const { error: insertError } = await service.from('notifications').insert({
          user_id: p.user_id,
          type: 'weekly_digest',
          channel: 'digest',
          title: summary.title,
          body,
          url: summary.url,
          data: { digest: true, frequency: 'weekly', count: items.length },
        });
        if (insertError) {
          failedUsers += 1;
          console.error('Cron digest in-app insert error', { userId: p.user_id, error: insertError });
          continue;
        }
        inAppDigestsCreated += 1;
        const { error: cursorError } = await service
          .from('notification_preferences')
          .update({ last_digest_sent_at_by_channel: buildDigestCursorUpdate(lastDigest, channels, sentAtIso) })
          .eq('user_id', p.user_id);
        if (cursorError) {
          console.error('Cron digest cursor update error', { userId: p.user_id, error: cursorError });
        }
        continue;
      }

      const userRes = await service.auth.admin.getUserById(p.user_id);
      const email = userRes.data.user?.email;
      if (!email) {
        skippedUsers += 1;
        continue;
      }

      const preparedDigest = prepareDigestForUser(items, subscription);

      try {
        await sendDigestEmail({
          to: email,
          frequency,
          digest: preparedDigest,
          weeklyOverviewHtmlBlock,
        });
        emailsSent += 1;

        const nextCursor = buildDigestCursorUpdate(lastDigest, channels, sentAtIso);
        const { error: updateError } = await service
          .from('notification_preferences')
          .update({ last_digest_sent_at_by_channel: nextCursor })
          .eq('user_id', p.user_id);

        if (updateError) {
          console.error('Cron digest cursor update error', {
            userId: p.user_id,
            error: updateError,
          });
        }
      } catch (e) {
        failedUsers += 1;
        console.error('Cron digest email send error', { userId: p.user_id, error: e });
      }
    }

    return NextResponse.json({
      ok: true,
      frequency,
      usersProcessed,
      emailsSent,
      skippedUsers,
      failedUsers,
      inAppDigestsCreated,
    });
  } catch (e) {
    console.error('Cron digest error', e);
    return NextResponse.json({ error: 'Cron error' }, { status: 500 });
  }
}
