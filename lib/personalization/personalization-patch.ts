import type { SignupUsagePurpose } from '@/lib/onboarding/signup-profile-config';
import {
  normalizePoliticalKnowledge,
  normalizeTopicInterests,
  normalizeUsagePurposes,
} from '@/lib/personalization/user-personalization';

export type PersonalizationPatchFields = {
  topic_interests?: string[];
  usage_purposes?: SignupUsagePurpose[];
  political_knowledge?: number | null;
};

export type PersonalizationPatchPlan = {
  /** Columns to write on `users` (may be empty). */
  updates: PersonalizationPatchFields;
  /** When true, merge topic_interests into notification_category_subscriptions. */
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