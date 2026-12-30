import {
  SIGNUP_AGE_GROUPS,
  SIGNUP_REFERRAL_SOURCES,
  type SignupAgeGroup,
  type SignupReferralSource,
} from '@/lib/onboarding/signup-profile-config';
import { isNorwayCountyCode } from '@/lib/polls/norway-counties';

export type SignupAttributionPayload = {
  referral_source: SignupReferralSource | null;
  fylke_code: string | null;
  age_group: SignupAgeGroup | null;
};

const REFERRAL_SET = new Set<string>(SIGNUP_REFERRAL_SOURCES);
const AGE_SET = new Set<string>(SIGNUP_AGE_GROUPS);

export function normalizeSignupAttributionPayload(raw: unknown): SignupAttributionPayload | null {
  if (raw == null || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;

  const referralRaw = body.referral_source;
  const referral_source =
    referralRaw == null || referralRaw === ''
      ? null
      : REFERRAL_SET.has(String(referralRaw))
        ? (String(referralRaw) as SignupReferralSource)
        : null;

  const fylkeRaw = body.fylke_code;
  const fylke_code =
    fylkeRaw == null || fylkeRaw === ''
      ? null
      : isNorwayCountyCode(String(fylkeRaw))
        ? String(fylkeRaw)
        : null;

  const ageRaw = body.age_group;
  const age_group =
    ageRaw == null || ageRaw === ''
      ? null
      : AGE_SET.has(String(ageRaw))
        ? (String(ageRaw) as SignupAgeGroup)
        : null;

  if (!referral_source && !fylke_code && !age_group) {
    return null;
  }

  return { referral_source, fylke_code, age_group };
}

export function readSignupAttributionClientFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem('fm.signup-attribution.submitted.v1') === '1';
  } catch {
    return false;
  }
}

export function writeSignupAttributionClientFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem('fm.signup-attribution.submitted.v1', '1');
  } catch {
    // private mode
  }
}