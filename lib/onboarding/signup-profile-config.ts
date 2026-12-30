/**
 * Shareable signup / profile-question config (fm-web + mobile).
 * Account-linked fields are stored on the user; anonymous fields are insert-only aggregates.
 */

import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';

/** Client-only guard — not enforced server-side (no linkage). */
export const SIGNUP_ATTRIBUTION_CLIENT_FLAG_KEY = 'fm.signup-attribution.submitted.v1';

export const SIGNUP_REFERRAL_SOURCES = [
  'search',
  'social',
  'friends_family',
  'news',
  'newsletter',
  'other',
] as const;

export type SignupReferralSource = (typeof SIGNUP_REFERRAL_SOURCES)[number];

export const SIGNUP_REFERRAL_SOURCE_LABELS: Record<SignupReferralSource, string> = {
  search: 'Søk',
  social: 'Sosiale medier',
  friends_family: 'Venner/familie',
  news: 'Nyheter',
  newsletter: 'Nyhetsbrev',
  other: 'Annet',
};

export const SIGNUP_USAGE_PURPOSES = [
  'read_cases',
  'vote',
  'share_opinion',
  'follow_stortinget',
  'other',
] as const;

export type SignupUsagePurpose = (typeof SIGNUP_USAGE_PURPOSES)[number];

export const SIGNUP_USAGE_PURPOSE_LABELS: Record<SignupUsagePurpose, string> = {
  read_cases: 'Lese om saker',
  vote: 'Stemme',
  share_opinion: 'Dele mening',
  follow_stortinget: 'Følge Stortinget',
  other: 'Annet',
};

export const SIGNUP_AGE_GROUPS = [
  '16-17',
  '18-24',
  '25-34',
  '35-44',
  '45-54',
  '55-66',
  '67+',
] as const;

export type SignupAgeGroup = (typeof SIGNUP_AGE_GROUPS)[number];

export const SIGNUP_AGE_GROUP_LABELS: Record<SignupAgeGroup, string> = {
  '16-17': '16–17',
  '18-24': '18–24',
  '25-34': '25–34',
  '35-44': '35–44',
  '45-54': '45–54',
  '55-66': '55–66',
  '67+': '67+',
};

export const POLITICAL_KNOWLEDGE_MIN = 1;
export const POLITICAL_KNOWLEDGE_MAX = 5;

export const POLITICAL_KNOWLEDGE_LABELS: Record<number, string> = {
  1: 'Lite',
  2: 'Noe',
  3: 'Middels',
  4: 'Ganske mye',
  5: 'Mye',
};

/** Topic taxonomy — mirrors hjertesaker / notification categories (`INTEREST_AREAS` in onboarding). */
export const SIGNUP_TOPIC_OPTIONS = [
  'Helse og omsorg',
  'Energi og miljø',
  'Utdanning og forskning',
  'Transport',
  'Næring',
  'Justis',
] as const;

export type SignupProfileQuestionId =
  | 'referral'
  | 'knowledge'
  | 'topics'
  | 'purpose'
  | 'fylke'
  | 'age';

export type SignupProfileStorageKind = 'account' | 'anonymous';

export type SignupProfileQuestion = {
  id: SignupProfileQuestionId;
  storage: SignupProfileStorageKind;
  title: string;
  description: string;
  skippable: true;
};

export const SIGNUP_PROFILE_QUESTIONS: readonly SignupProfileQuestion[] = [
  {
    id: 'referral',
    storage: 'anonymous',
    title: 'Hvor fant du oss?',
    description: 'Hjelper oss å forstå hvordan folk oppdager Folkets Meninger — svaret lagres anonymt.',
    skippable: true,
  },
  {
    id: 'knowledge',
    storage: 'account',
    title: 'Hvor mye kan du om politikk?',
    description: 'Vi tilpasser forklaringer og begreper på kontoen din (kan endres senere).',
    skippable: true,
  },
  {
    id: 'topics',
    storage: 'account',
    title: 'Hvilke temaer interesserer deg?',
    description: 'Vi prioriterer saker og varsler ut fra valgene dine.',
    skippable: true,
  },
  {
    id: 'purpose',
    storage: 'account',
    title: 'Hva vil du bruke Folkets Meninger til?',
    description: 'Velg ett eller flere — påvirker blant annet omvisningen.',
    skippable: true,
  },
  {
    id: 'fylke',
    storage: 'anonymous',
    title: 'Fylke',
    description: 'Valgfritt, brukes bare i anonyme statistikktall (ikke koblet til kontoen).',
    skippable: true,
  },
  {
    id: 'age',
    storage: 'anonymous',
    title: 'Aldersgruppe',
    description: 'Valgfritt og anonymt — brukes bare i aggregerte tall.',
    skippable: true,
  },
] as const;

export const SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE = MIN_PUBLIC_AGGREGATE_N;

export const SIGNUP_REFERRAL_OTHER_MAX_LENGTH = 200;