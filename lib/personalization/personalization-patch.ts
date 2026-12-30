import type { SignupUsagePurpose } from '@/lib/onboarding/signup-profile-config';
import {
  normalizePoliticalKnowledge,
  normalizeTopicInterests,
  normalizeUsagePurposes,
} from '@/lib/personalization/user-personalization';

/** API / client field names (signup wizard, profile form). */
export type PersonalizationPatchFields = {
  topic_interests?: string[];
  usage_purposes?: SignupUsagePurpose[];
  political_knowledge?: number | null;
};

/** `public.users` column names from migration `20261230140000_signup_profile_personalization.sql`. */
export const PERSONALIZATION_USERS_DB_COLUMNS = {
  topic_interests: 'personalization_topic_interests',
  usage_purposes: 'personalization_usage_purposes',
  political_knowledge: 'personalization_political_knowledge',
  updated_at: 'personalization_updated_at',
} as const;

export type PersonalizationPatchPlan = {
  updates: PersonalizationPatchFields;
  syncTopicNotifications: boolean;
  topic_interests: string[];
};

export function planPersonalizationPatch(body: Record<string, unknown>): PersonalizationPatchPlan {
  const updates: PersonalizationPatchFields = {};
  let syncTopicNotifications = false;
  let topic_interests: string[] = [];

  if ('topic_interests' in body) {
    topic_interests = normalizeTopicInterests(body.topic_interests);
    updates.topic_interests = topic_interests;
    syncTopicNotifications = true;
  }

  if ('usage_purposes' in body) {
    updates.usage_purposes = normalizeUsagePurposes(body.usage_purposes);
  }

  if ('political_knowledge' in body) {
    updates.political_knowledge = normalizePoliticalKnowledge(body.political_knowledge);
  }

  return { updates, syncTopicNotifications, topic_interests };
}

/** Map API patch fields to Supabase `users` row keys. */
export function personalizationUsersRowFromPatch(
  updates: PersonalizationPatchFields,
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if ('topic_interests' in updates) {
    row[PERSONALIZATION_USERS_DB_COLUMNS.topic_interests] = updates.topic_interests;
  }
  if ('usage_purposes' in updates) {
    row[PERSONALIZATION_USERS_DB_COLUMNS.usage_purposes] = updates.usage_purposes;
  }
  if ('political_knowledge' in updates) {
    row[PERSONALIZATION_USERS_DB_COLUMNS.political_knowledge] = updates.political_knowledge;
  }
  return row;
}