import { isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import {
  getMissingRybbitInsightEnvKeys,
  isRybbitInsightConfigured,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';

/** Påkrevd for å lagre utkast i publishing_some_drafts. */
export const SOME_MOTOR_REQUIRED_ENV_KEYS = ['SUPABASE_SERVICE_ROLE_KEY'] as const;

/** Valgfritt — uten disse faller motoren tilbake eller hopper over delkilder. */
export const SOME_MOTOR_OPTIONAL_ENV_GROUPS: ReadonlyArray<{
  label: string;
  keys: readonly string[];
  satisfied: () => boolean;
}> = [
  {
    label: 'Lokal AI (tekstforbedring)',
    keys: ['ANSWER_LLM_URL', 'OLLAMA_BASE_URL', 'ANSWER_LLM_MODEL'],
    satisfied: () => isAnswerLlmConfigured(),
  },
  {
    label: 'CMS bloggliste',
    keys: ['CMS_URL', 'CMS_API_KEY'],
    satisfied: () => isCmsConfigured(),
  },
  {
    label: 'Rybbit trafikk-kandidater',
    keys: ['RYBBIT_LAN_URL', 'RYBBIT_SITE_ID', 'RYBBIT_API_KEY', 'RYBBIT_PRIVATE_LINK_KEY'],
    satisfied: () => isRybbitInsightConfigured(),
  },
];

export function listMissingSomeMotorRequiredEnvKeys(): string[] {
  return SOME_MOTOR_REQUIRED_ENV_KEYS.filter((key) => !process.env[key]?.trim());
}

export function listMissingSomeMotorOptionalEnvKeyNames(): string[] {
  const missing = new Set<string>();
  for (const group of SOME_MOTOR_OPTIONAL_ENV_GROUPS) {
    if (group.satisfied()) continue;
    if (group.label === 'Rybbit trafikk-kandidater') {
      for (const key of getMissingRybbitInsightEnvKeys()) {
        missing.add(key);
      }
      continue;
    }
    for (const key of group.keys) {
      if (!process.env[key]?.trim()) {
        missing.add(key);
      }
    }
  }
  return [...missing].sort();
}