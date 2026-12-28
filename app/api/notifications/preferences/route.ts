import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { normalizeEmailFrequencyByChannel } from '@/lib/notifications/preferences';
import {
  NOTIFICATION_EMAIL_OPT_IN_COLUMN,
  NOTIFICATION_PREFERENCE_COLUMNS,
  NOTIFICATION_PREFERENCE_COLUMNS_WITH_OPT_IN,
  normalizeNotificationPreferences,
  isMissingColumnError,
} from '@/lib/notifications/filters';
import { buildPreferencesUpdateFromPost, resolveNotificationEmailDeliveryState } from '@/lib/notifications/email-delivery-state';
import { hasFullNotificationEntitlements, normalizeFrequenciesForTier } from '@/lib/stemme-plus/gates';
import { getOwnSubscription } from '@/lib/stemme-plus/service';
import { isStemmePlusActive } from '@/lib/stemme-plus/tier';

export const dynamic = 'force-dynamic';

const LEGACY_COLUMNS = 'email_enabled,email_frequency_by_channel';
const ALL_COLUMNS = `${LEGACY_COLUMNS},${NOTIFICATION_PREFERENCE_COLUMNS_WITH_OPT_IN}`;
const ALL_COLUMNS_WITHOUT_OPT_IN = `${LEGACY_COLUMNS},${NOTIFICATION_PREFERENCE_COLUMNS}`;

type SupabaseServer = Awaited<ReturnType<typeof getServerSupabase>>;

async function loadRow(supabase: SupabaseServer, userId: string) {
  let optInColumnAvailable = true;
  let full = await supabase
    .from('notification_preferences')
    .select(ALL_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (full.error && isMissingColumnError(full.error)) {
    optInColumnAvailable = false;
    full = await supabase
      .from('notification_preferences')
      .select(ALL_COLUMNS_WITHOUT_OPT_IN)
      .eq('user_id', userId)
      .maybeSingle();
  }
  if (!full.error || !isMissingColumnError(full.error)) {
    return {
      data: full.data as Record<string, unknown> | null,
      error: full.error,
      hasV2: true,
      optInColumnAvailable,
    };
  }
  optInColumnAvailable = false;
  const legacy = await supabase
    .from('notification_preferences')
    .select(LEGACY_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  return {
    data: legacy.data as Record<string, unknown> | null,
    error: legacy.error,
    hasV2: false,
    optInColumnAvailable,
  };
}

function buildResponse(
  row: Record<string, unknown> | null,
  subscription: Awaited<ReturnType<typeof getOwnSubscription>>,
  hasV2: boolean,
  optInColumnAvailable: boolean,
) {
  const isPlus = isStemmePlusActive(subscription);
  const fullEntitlements = hasFullNotificationEntitlements(subscription);
  const v2 = normalizeNotificationPreferences(hasV2 ? row : null, fullEntitlements);
  const emailState = resolveNotificationEmailDeliveryState({
    row,
    subscription,
    fullEntitlements,
    hasV2,
  });

  return {
    preferences: {
      email_enabled: emailState.ui.email_enabled,
      email_frequency_by_channel: normalizeFrequenciesForTier(
        emailState.ui.email_frequency_by_channel,
        subscription,
      ),
      notification_email_opt_in: emailState.ui.notification_email_opt_in,
      ...v2,
      channel_email: emailState.ui.channel_email,
      frequency: emailState.ui.frequency,
    },
    notification_email_opt_in: emailState.ui.notification_email_opt_in,
    notification_email_opt_in_available: optInColumnAvailable,
    stemme_plus: isPlus,
    full_notification_entitlements: fullEntitlements,
    v2_available: hasV2,
  };
}

export async function GET() {
  try {
    const supabase = await getServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
    }

    const loaded = await loadRow(supabase, user.id);
    if (loaded.error) {
      console.error('Preferences fetch error', loaded.error);
      return NextResponse.json({ error: 'Kunne ikke hente innstillinger' }, { status: 500 });
    }

    let row = loaded.data;
    if (!row) {
      const { error: insertError } = await supabase.from('notification_preferences').insert({
        user_id: user.id,
        email_frequency_by_channel: normalizeEmailFrequencyByChannel(null),
      });
      if (insertError) {
        console.error('Preferences insert error', insertError);
        return NextResponse.json({ error: 'Kunne ikke opprette innstillinger' }, { status: 500 });
      }
      const inserted = await loadRow(supabase, user.id);
      row = inserted.data;
      loaded.optInColumnAvailable = inserted.optInColumnAvailable;
    }

    const subscription = await getOwnSubscription(user.id);
    return NextResponse.json(
      buildResponse(row, subscription, loaded.hasV2, loaded.optInColumnAvailable),
    );
  } catch (e) {
    console.error('Preferences GET error', e);
    return NextResponse.json({ error: 'En feil oppstod' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await getServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
    }

    const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') {
      return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
    }

    const subscription = await getOwnSubscription(user.id);
    const fullEntitlements = hasFullNotificationEntitlements(subscription);

    const current = await loadRow(supabase, user.id);
    if (current.error) {
      console.error('Preferences fetch error', current.error);
      return NextResponse.json({ error: 'Kunne ikke hente innstillinger' }, { status: 500 });
    }

    const touchesV2 = NOTIFICATION_PREFERENCE_COLUMNS.split(',').some((key) => key in payload);
    if (touchesV2 && !current.hasV2) {
      return NextResponse.json(
        { error: 'Nye varslingsinnstillinger er ikke tilgjengelige ennå (databasen mangler migrering).' },
        { status: 503 },
      );
    }

    const { update, consent } = buildPreferencesUpdateFromPost({
      payload,
      current: current.data,
      subscription,
      hasV2: current.hasV2,
      fullEntitlements,
      userId: user.id,
    });

    if (consent.requestedOptIn === true && !current.optInColumnAvailable) {
      return NextResponse.json(
        {
          error:
            'E-postvalg kan ikke lagres ennå (databasen mangler migrering for e-postsamtykke).',
        },
        { status: 503 },
      );
    }

    let { error } = await supabase.from('notification_preferences').upsert(update, { onConflict: 'user_id' });
    if (
      error &&
      isMissingColumnError(error) &&
      NOTIFICATION_EMAIL_OPT_IN_COLUMN in update &&
      consent.requestedOptIn === true
    ) {
      return NextResponse.json(
        {
          error:
            'E-postvalg kan ikke lagres ennå (databasen mangler migrering for e-postsamtykke).',
        },
        { status: 503 },
      );
    }
    if (error && isMissingColumnError(error) && NOTIFICATION_EMAIL_OPT_IN_COLUMN in update) {
      const { [NOTIFICATION_EMAIL_OPT_IN_COLUMN]: _removed, ...withoutOptIn } = update;
      void _removed;
      ({ error } = await supabase.from('notification_preferences').upsert(withoutOptIn, { onConflict: 'user_id' }));
    }
    if (error) {
      console.error('Preferences update error', error);
      return NextResponse.json({ error: 'Kunne ikke lagre innstillinger' }, { status: 500 });
    }

    const saved = await loadRow(supabase, user.id);
    return NextResponse.json(
      buildResponse(saved.data, subscription, saved.hasV2, saved.optInColumnAvailable),
    );
  } catch (e) {
    console.error('Preferences POST error', e);
    return NextResponse.json({ error: 'En feil oppstod' }, { status: 500 });
  }
}