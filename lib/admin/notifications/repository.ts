import { getServiceSupabase } from '@/lib/supabase';
import type {
  AdminNotificationType,
  NotifyAdminInput,
  StoredAdminNotification,
} from '@/lib/admin/notifications/types';
import {
  buildDisabledByUser,
  mergePreferencesForUser,
} from '@/lib/admin/notifications/preferences';

export async function insertAdminNotification(
  input: NotifyAdminInput,
): Promise<StoredAdminNotification> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('admin_notifications')
    .insert({
      type: input.type,
      severity: input.severity,
      title: input.title,
      body: input.body,
      url: input.url ?? null,
    })
    .select('id, type, severity, title, body, url, read_at, created_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Kunne ikke lagre admin-varsel');
  }

  return data as StoredAdminNotification;
}

export async function listAdminUserIds(): Promise<string[]> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase.from('user_roles').select('user_id').eq('role', 'admin');

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => row.user_id as string);
}

export async function loadDeliveryPreferenceContext(): Promise<{
  adminUserIds: string[];
  disabledByUser: Map<string, Set<AdminNotificationType>>;
}> {
  const supabase = getServiceSupabase();
  const [adminsResult, prefsResult] = await Promise.all([
    supabase.from('user_roles').select('user_id').eq('role', 'admin'),
    supabase.from('admin_notification_preferences').select('user_id, type, enabled'),
  ]);

  if (adminsResult.error) {
    throw new Error(adminsResult.error.message);
  }
  if (prefsResult.error) {
    throw new Error(prefsResult.error.message);
  }

  const adminUserIds = (adminsResult.data ?? []).map((row) => row.user_id as string);
  const disabledByUser = buildDisabledByUser(
    (prefsResult.data ?? []) as {
      user_id: string;
      type: AdminNotificationType;
      enabled: boolean;
    }[],
  );

  return { adminUserIds, disabledByUser };
}

export async function listAdminNotifications(input: {
  limit: number;
  unreadOnly?: boolean;
}): Promise<StoredAdminNotification[]> {
  const supabase = getServiceSupabase();
  let query = supabase
    .from('admin_notifications')
    .select('id, type, severity, title, body, url, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(input.limit);

  if (input.unreadOnly) {
    query = query.is('read_at', null);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as StoredAdminNotification[];
}

export async function countUnreadAdminNotifications(): Promise<number> {
  const supabase = getServiceSupabase();
  const { count, error } = await supabase
    .from('admin_notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);

  if (error) {
    throw new Error(error.message);
  }

  if (count === null || !Number.isSafeInteger(count) || count < 0) {
    throw new Error('Kunne ikke bekrefte antall uleste admin-varsler');
  }
  return count;
}

export async function markAdminNotificationRead(id: string): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('admin_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);

  if (error) {
    throw new Error(error.message);
  }
}

export async function markAllAdminNotificationsRead(): Promise<number> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('admin_notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null)
    .select('id');

  if (error) {
    throw new Error(error.message);
  }

  return data?.length ?? 0;
}

export async function getAdminNotificationPreferences(
  userId: string,
): Promise<{ type: AdminNotificationType; enabled: boolean }[]> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('admin_notification_preferences')
    .select('type, enabled')
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return mergePreferencesForUser(
    (data ?? []) as { type: AdminNotificationType; enabled: boolean }[],
  );
}

export type AdminPushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  user_agent: string | null;
  created_at: string;
  last_used_at: string;
};

export async function listPushSubscriptions(): Promise<AdminPushSubscriptionRow[]> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('admin_notification_push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth_key, user_agent, created_at, last_used_at');

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as AdminPushSubscriptionRow[];
}

export async function upsertPushSubscription(input: {
  userId: string;
  endpoint: string;
  p256dh: string;
  authKey: string;
  userAgent?: string | null;
}): Promise<void> {
  const supabase = getServiceSupabase();
  const now = new Date().toISOString();
  const { error } = await supabase.from('admin_notification_push_subscriptions').upsert(
    {
      user_id: input.userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth_key: input.authKey,
      user_agent: input.userAgent ?? null,
      last_used_at: now,
    },
    { onConflict: 'endpoint' },
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function deletePushSubscriptionByEndpoint(endpoint: string): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('admin_notification_push_subscriptions')
    .delete()
    .eq('endpoint', endpoint);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deletePushSubscriptionForUser(
  userId: string,
  endpoint: string,
): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('admin_notification_push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', endpoint);

  if (error) {
    throw new Error(error.message);
  }
}

export async function touchPushSubscriptionLastUsed(endpoint: string): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('admin_notification_push_subscriptions')
    .update({ last_used_at: new Date().toISOString() })
    .eq('endpoint', endpoint);

  if (error) {
    throw new Error(error.message);
  }
}

export async function setAdminNotificationPreferences(
  userId: string,
  preferences: { type: AdminNotificationType; enabled: boolean }[],
): Promise<void> {
  const supabase = getServiceSupabase();
  const now = new Date().toISOString();
  const rows = preferences.map((pref) => ({
    user_id: userId,
    type: pref.type,
    enabled: pref.enabled,
    updated_at: now,
  }));

  const { error } = await supabase.from('admin_notification_preferences').upsert(rows, {
    onConflict: 'user_id,type',
  });

  if (error) {
    throw new Error(error.message);
  }
}