import {
  POLITICAL_KNOWLEDGE_MAX,
  POLITICAL_KNOWLEDGE_MIN,
  SIGNUP_TOPIC_OPTIONS,
  SIGNUP_USAGE_PURPOSES,
  type SignupUsagePurpose,
} from '@/lib/onboarding/signup-profile-config';

export type UserPersonalization = {
  topic_interests: string[];
  political_knowledge: number | null;
  usage_purposes: SignupUsagePurpose[];
  updated_at: string | null;
};

const TOPIC_SET = new Set<string>(SIGNUP_TOPIC_OPTIONS);
const PURPOSE_SET = new Set<string>(SIGNUP_USAGE_PURPOSES);

export function normalizeTopicInterests(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const cleaned = [
    ...new Set(values.map((v) => String(v).trim()).filter((v) => v.length > 0 && TOPIC_SET.has(v))),
  ];
  cleaned.sort((a, b) => a.localeCompare(b, 'nb'));
  return cleaned;
}

export function normalizeUsagePurposes(values: unknown): SignupUsagePurpose[] {
  if (!Array.isArray(values)) return [];
  const cleaned = [
    ...new Set(
      values
        .map((v) => String(v).trim())
        .filter((v): v is SignupUsagePurpose => PURPOSE_SET.has(v)),
    ),
  ];
  return cleaned;
}

export function normalizePoliticalKnowledge(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < POLITICAL_KNOWLEDGE_MIN || rounded > POLITICAL_KNOWLEDGE_MAX) return null;
  return rounded;
}

export function parseUserPersonalizationRow(row: {
  personalization_topic_interests?: unknown;
  personalization_political_knowledge?: unknown;
  personalization_usage_purposes?: unknown;
  personalization_updated_at?: unknown;
} | null): UserPersonalization {
  return {
    topic_interests: normalizeTopicInterests(row?.personalization_topic_interests),
    political_knowledge: normalizePoliticalKnowledge(row?.personalization_political_knowledge),
    usage_purposes: normalizeUsagePurposes(row?.personalization_usage_purposes),
    updated_at:
      typeof row?.personalization_updated_at === 'string' ? row.personalization_updated_at : null,
  };
}

export function shouldShowExtraPoliticalHelp(knowledge: number | null | undefined): boolean {
  if (knowledge == null) return false;
  return knowledge <= 2;
}

export function hasAccountPersonalization(data: UserPersonalization): boolean {
  return (
    data.topic_interests.length > 0 ||
    data.political_knowledge != null ||
    data.usage_purposes.length > 0
  );
}