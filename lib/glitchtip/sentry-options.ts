import type { Options } from '@sentry/core';
import {
  GLITCHTIP_IGNORED_CLIENT_ABORT_MESSAGES,
  glitchtipBeforeSend,
} from '@/lib/glitchtip/client-abort-noise';

export const GLITCHTIP_TRACES_SAMPLE_RATE = 0.01;

/** Shared GlitchTip/Sentry init fields (no session health tracking). */
export function glitchtipInitOptions(dsn: string): Options {
  return {
    dsn,
    tracesSampleRate: GLITCHTIP_TRACES_SAMPLE_RATE,
    ignoreErrors: [...GLITCHTIP_IGNORED_CLIENT_ABORT_MESSAGES],
    beforeSend: glitchtipBeforeSend,
    integrations: (defaults) =>
      defaults.filter((integration) => integration.name !== 'BrowserSession'),
  };
}