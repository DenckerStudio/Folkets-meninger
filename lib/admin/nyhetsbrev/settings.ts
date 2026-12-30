import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { NewsletterSendSettings } from '@/lib/admin/nyhetsbrev/send-plan';

const DEFAULT_SETTINGS: NewsletterSendSettings = { sendHour: 15, sendMinute: 0 };

export async function loadNewsletterSendSettings(): Promise<NewsletterSendSettings> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return DEFAULT_SETTINGS;
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('admin_newsletter_settings')
    .select('send_hour, send_minute')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/nyhetsbrev] settings read', error);
    return DEFAULT_SETTINGS;
  }
  if (!data) return DEFAULT_SETTINGS;
  return {
    sendHour: Number(data.send_hour ?? DEFAULT_SETTINGS.sendHour),
    sendMinute: Number(data.send_minute ?? DEFAULT_SETTINGS.sendMinute),
  };
}

export async function updateNewsletterSendSettings(
  patch: Partial<NewsletterSendSettings>,
  actorUserId: string,
): Promise<{ ok: true; settings: NewsletterSendSettings } | { ok: false; error: string }> {
  const current = await loadNewsletterSendSettings();
  const next = {
    sendHour: patch.sendHour ?? current.sendHour,
    sendMinute: patch.sendMinute ?? current.sendMinute,
  };
  if (next.sendHour < 0 || next.sendHour > 23 || next.sendMinute < 0 || next.sendMinute > 59) {
    return { ok: false, error: 'Ugyldig klokkeslett.' };
  }

  const service = getServiceSupabase();
  const { error } = await service.from('admin_newsletter_settings').upsert({
    id: 1,
    send_hour: next.sendHour,
    send_minute: next.sendMinute,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    logPostgrestError('[admin/nyhetsbrev] settings update', error);
    return { ok: false, error: 'Kunne ikke lagre innstillinger.' };
  }

  void actorUserId;
  return { ok: true, settings: next };
}