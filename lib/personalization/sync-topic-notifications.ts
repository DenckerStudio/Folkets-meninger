import type { SupabaseClient } from '@supabase/supabase-js';

/** Merge signup/profile topics into hjertesaker — never remove existing categories. */
export async function mergeTopicInterestsIntoNotificationSubscriptions(
  service: SupabaseClient,
  userId: string,
  topicInterests: string[],
): Promise<void> {
  if (topicInterests.length === 0) return;

  const { data: existing, error: readError } = await service
    .from('notification_category_subscriptions')
    .select('category')
    .eq('user_id', userId);

  if (readError) {
    console.warn('personalization category read', readError.message);
    return;
  }

  const have = new Set((existing ?? []).map((row) => String(row.category)));
  const toInsert = topicInterests.filter((category) => !have.has(category));
  if (toInsert.length === 0) return;

  const { error: insError } = await service
    .from('notification_category_subscriptions')
    .insert(toInsert.map((category) => ({ user_id: userId, category })));

  if (insError) {
    console.warn('personalization category sync', insError.message);
  }
}