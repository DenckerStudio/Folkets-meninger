import type { ErrorEvent, EventHint } from '@sentry/core';

/** Matches Next.js Data Cache revalidate for Stortinget list-export (see stortinget-saker-cache). */
export const GLITCHTIP_IGNORED_CLIENT_ABORT_MESSAGES = [
  'failed to pipe response',
  'aborted',
] as const;

const IGNORED_MESSAGE_SET = new Set<string>(GLITCHTIP_IGNORED_CLIENT_ABORT_MESSAGES);

function errnoCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/** Client/bot closed the connection before a streamed response finished (Next.js server noise). */
export function isGlitchtipClientAbortNoise(error: unknown): boolean {
  if (error == null) return false;

  if (error instanceof Error) {
    if (error.name === 'AbortError') return true;
    if (IGNORED_MESSAGE_SET.has(error.message)) return true;
  }

  const message = error instanceof Error ? error.message : String(error);
  if (IGNORED_MESSAGE_SET.has(message)) return true;

  if (errnoCode(error) === 'ECONNRESET') return true;

  return false;
}

function exceptionLooksLikeClientAbort(event: ErrorEvent): boolean {
  const values = event.exception?.values;
  if (!values?.length) return false;

  for (const entry of values) {
    const message = entry.value?.trim();
    if (message === 'failed to pipe response' || message === 'aborted') return true;
    if (entry.type === 'AbortError') return true;
  }

  return false;
}

export function glitchtipBeforeSend(event: ErrorEvent, hint?: EventHint): ErrorEvent | null {
  if (isGlitchtipClientAbortNoise(hint?.originalException)) return null;
  if (exceptionLooksLikeClientAbort(event)) return null;
  return event;
}