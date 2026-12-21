import type { Options } from '@sentry/core';

export const GLITCHTIP_TRACES_SAMPLE_RATE = 0.01;

/** Shared GlitchTip/Sentry init fields (no session health tracking). */
export function glitchtipInitOptions(dsn: string): Options {
  return {
    dsn,
    tracesSampleRate: GLITCHTIP_TRACES_SAMPLE_RATE,
    integrations: (defaults) =>
      defaults.filter((integration) => integration.name !== 'BrowserSession'),
  };
}