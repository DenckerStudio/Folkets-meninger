import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { getServiceSupabase } from '@/lib/supabase';
import { ensurePublicUser } from '@/lib/ensure-public-user';
import {
  PERSONALIZATION_USERS_DB_COLUMNS,
  personalizationUsersRowFromPatch,
  planPersonalizationPatch,
} from '@/lib/personalization/personalization-patch';
import { mergeTopicInterestsIntoNotificationSubscriptions } from '@/lib/personalization/sync-topic-notifications';
import { parseUserPersonalizationRow } from '@/lib/personalization/user-personalization';

export const dynamic = 'force-dynamic';

const SELECT_COLUMNS =
  'personalization_topic_interests, personalization_political_knowledge, personalization_usage_purposes, personalization_updated_at';

async function loadPersonalization(userId: string) {
  const service = getServiceSupabase();
  const { data, error } = await service.from('users').select(SELECT_COLUMNS).eq('id', userId).maybeSingle();
  if (error && !/column/i.test(error.message ?? '')) {
    throw error;
  }
  return parseUserPersonalizationRow(data ?? null);
}

export async function GET() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  try {
    const personalization = await loadPersonalization(user.id);
    return NextResponse.json({ personalization });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke hente personalisering' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const plan = planPersonalizationPatch(body);

  if (Object.keys(plan.updates).length === 0) {
    return NextResponse.json({ error: 'Ingen felter å oppdatere' }, { status: 400 });
  }

  await ensurePublicUser(user);

  const service = getServiceSupabase();
  const row = {
    ...personalizationUsersRowFromPatch(plan.updates),
    [PERSONALIZATION_USERS_DB_COLUMNS.updated_at]: new Date().toISOString(),
  };

  const { error } = await service.from('users').update(row).eq('id', user.id);

  if (error) {
    console.error('personalization update', error.message);
    return NextResponse.json({ error: 'Kunne ikke lagre' }, { status: 500 });
  }

  if (plan.syncTopicNotifications) {
    await mergeTopicInterestsIntoNotificationSubscriptions(
      service,
      user.id,
      plan.topic_interests,
    );
  }

  const personalization = await loadPersonalization(user.id);
  return NextResponse.json({ ok: true, personalization });
}

export async function DELETE() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  const service = getServiceSupabase();
  const { error } = await service
    .from('users')
    .update({
      personalization_topic_interests: [],
      personalization_usage_purposes: [],
      personalization_political_knowledge: null,
      personalization_updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Kunne ikke slette' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}