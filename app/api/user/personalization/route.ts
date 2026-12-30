import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { getServiceSupabase } from '@/lib/supabase';
import { ensurePublicUser } from '@/lib/ensure-public-user';
import {
  normalizePoliticalKnowledge,
  normalizeTopicInterests,
  normalizeUsagePurposes,
  parseUserPersonalizationRow,
} from '@/lib/personalization/user-personalization';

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

  const body = await request.json().catch(() => ({}));
  const topic_interests = normalizeTopicInterests(body.topic_interests);
  const usage_purposes = normalizeUsagePurposes(body.usage_purposes);
  const political_knowledge = normalizePoliticalKnowledge(body.political_knowledge);

  await ensurePublicUser(user);

  const service = getServiceSupabase();
  const { error } = await service
    .from('users')
    .update({
      personalization_topic_interests: topic_interests,
      personalization_usage_purposes: usage_purposes,
      personalization_political_knowledge: political_knowledge,
      personalization_updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    console.error('personalization update', error.message);
    return NextResponse.json({ error: 'Kunne ikke lagre' }, { status: 500 });
  }

  if ('topic_interests' in body) {
    await service.from('notification_category_subscriptions').delete().eq('user_id', user.id);
    if (topic_interests.length > 0) {
      const { error: insError } = await service.from('notification_category_subscriptions').insert(
        topic_interests.map((category) => ({ user_id: user.id, category })),
      );
      if (insError) {
        console.warn('personalization category sync', insError.message);
      }
    }
  }

  return NextResponse.json({
    ok: true,
    personalization: {
      topic_interests,
      usage_purposes,
      political_knowledge,
    },
  });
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

  await service.from('notification_category_subscriptions').delete().eq('user_id', user.id);

  return NextResponse.json({ ok: true });
}