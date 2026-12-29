/**
 * Sentrale produktbrytere (reversibelt via miljøvariabler på fm-web / fm-admin).
 */

const TRUTHY = new Set(['1', 'true', 'yes', 'on']);
const FALSY = new Set(['0', 'false', 'no', 'off']);

function readEnvFlag(...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return undefined;
}

function envFlagEnabled(
  keys: string[],
  defaultWhenUnset: boolean,
): boolean {
  const raw = readEnvFlag(...keys);
  if (raw === undefined) return defaultWhenUnset;
  const lower = raw.toLowerCase();
  if (TRUTHY.has(lower)) return true;
  if (FALSY.has(lower)) return false;
  return defaultWhenUnset;
}

/** Stemme+ er pauset i produktet (skjules i UI, ingen nye kjøp). Eksisterende abonnement i Stripe påvirkes ikke. */
export function isStemmePlusProductPaused(): boolean {
  return envFlagEnabled(
    ['FM_STEMME_PLUS_PAUSED', 'NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED'],
    true,
  );
}

/** Synlig for klientkomponenter uten hemmeligheter. */
export function isStemmePlusProductPausedPublic(): boolean {
  return isStemmePlusProductPaused();
}

/** Brukerstyrt BYOK (egen LLM-nøkkel). Av som standard etter pause — kan skrus på igjen senere. */
export function isUserByokEnabled(): boolean {
  if (isStemmePlusProductPaused()) return false;
  return envFlagEnabled(['FM_USER_BYOK_ENABLED'], false);
}

/** Synlig for klient (skjul nøkkel-UI). */
export function isUserByokEnabledPublic(): boolean {
  if (isStemmePlusProductPausedPublic()) return false;
  return envFlagEnabled(['NEXT_PUBLIC_FM_USER_BYOK_ENABLED'], false);
}

export function isUserLlmAssistEnabledPublic(): boolean {
  return isUserByokEnabledPublic();
}

/** AI-chat (orb, panel, POST /api/chat, forslag). Av som standard — skru på med FM_AI_CHAT_ENABLED=true. */
export function isAiChatEnabled(): boolean {
  return envFlagEnabled(
    ['FM_AI_CHAT_ENABLED', 'NEXT_PUBLIC_FM_AI_CHAT_ENABLED'],
    false,
  );
}

export function isAiChatEnabledPublic(): boolean {
  return isAiChatEnabled();
}

/** LLM-kall med brukerens nøkkel (rettskriving med modell, høringsutkast). */
export function isUserLlmAssistEnabled(): boolean {
  return isUserByokEnabled();
}

/** Server/API: kun runtime `FM_PUBLIC_DONATIONS_ENABLED` (ikke bake-in fra NEXT_PUBLIC). */
export function isPublicDonationsEnabled(): boolean {
  const raw = process.env.FM_PUBLIC_DONATIONS_ENABLED?.trim();
  if (raw === undefined) return false;
  const lower = raw.toLowerCase();
  if (TRUTHY.has(lower)) return true;
  if (FALSY.has(lower)) return false;
  return false;
}

/** Klient uten serverprop — statisk NEXT_PUBLIC_* (footer bruker serverprop). */
export function isPublicDonationsEnabledPublic(): boolean {
  const raw = process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED?.trim();
  if (raw === undefined) return false;
  const lower = raw.toLowerCase();
  if (TRUTHY.has(lower)) return true;
  if (FALSY.has(lower)) return false;
  return false;
}

export const STEMME_PLUS_PURCHASES_BLOCKED_MESSAGE =
  'Stemme+ er midlertidig ikke tilgjengelig for nye abonnement. Eksisterende abonnement kan administreres i innstillinger.';

export const PUBLIC_DONATIONS_DISABLED_MESSAGE =
  'Frivillig støtte til driften er ikke tilgjengelig akkurat nå. Takk for interessen.';