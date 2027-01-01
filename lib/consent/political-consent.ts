export const POLITICAL_CONSENT_TEXT_VERSION = '2026-10-17';

// Exact disclosure for an explicit grant in the public opinion flow.
export const OPINION_STORAGE_CONSENT_TEXT_VERSION = '2027-01-01-opinions-storage';

export function isOpinionStorageGrant(body: unknown, authenticatedUserId: string): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !authenticatedUserId) return false;
  const input = body as Record<string, unknown>;
  return Object.keys(input).length === 3
    && input.action === 'grant_storage'
    && input.storage === true
    && input.expectedUserId === authenticatedUserId;
}

export type PoliticalConsentPurpose =
  | 'political_storage'
  | 'political_profiling'
  | 'political_byok_activity';

export type PoliticalConsentState = {
  storage: boolean;
  profiling: boolean;
  byokActivity: boolean;
  textVersion: string;
};

export const EMPTY_POLITICAL_CONSENT_STATE: PoliticalConsentState = {
  storage: false,
  profiling: false,
  byokActivity: false,
  textVersion: POLITICAL_CONSENT_TEXT_VERSION,
};

export function hasPoliticalStorageConsent(state: PoliticalConsentState): boolean {
  return state.storage;
}

export function hasPoliticalProfilingConsent(state: PoliticalConsentState): boolean {
  return state.profiling;
}

export function hasPoliticalByokActivityConsent(state: PoliticalConsentState): boolean {
  return state.byokActivity;
}
