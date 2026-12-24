/**
 * Enforced Content-Security-Policy for fm-web (see next.config.ts headers).
 * Umami loads via same-origin /stats/*; Rybbit via /api/rybbit/* — no extra script-src hosts for analytics.
 */

const PRODUCTION_IMG_HOSTS = [
  'https://data.stortinget.no',
  'https://upload.wikimedia.org',
  'https://cms.folkets-meninger.no',
  'https://supabase.heyklever.app',
  'https://www.folkets-meninger.no',
  'https://folkets-meninger.no',
] as const;

const DEFAULT_FORMBRICKS_ORIGIN = 'https://svar.heyklever.app';

/** Cap.js hashwx WASM fallback CDN (see cap-widget / capjs-core). */
const CAP_JS_WASM_CDN_ORIGIN = 'https://cdn.jsdelivr.net';

function readOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

function supabaseConnectOrigins(): string[] {
  const origin = readOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!origin) {
    return ['https://supabase.heyklever.app', 'wss://supabase.heyklever.app'];
  }
  const wsOrigin = origin.startsWith('https://')
    ? `wss://${origin.slice('https://'.length)}`
    : origin.startsWith('http://')
      ? `ws://${origin.slice('http://'.length)}`
      : null;
  return wsOrigin ? [origin, wsOrigin] : [origin];
}

function formbricksOrigins(): string[] {
  const origin =
    readOrigin(process.env.NEXT_PUBLIC_FORMBRICKS_APP_URL) ?? DEFAULT_FORMBRICKS_ORIGIN;
  return [origin];
}

function joinDirective(name: string, sources: string[]): string {
  return `${name} ${sources.join(' ')}`;
}

/** CSP body shared by the main site and embeddable /embed routes. */
export function buildFmWebCspDirectives(): string {
  const connectSources = [
    "'self'",
    ...supabaseConnectOrigins(),
    ...formbricksOrigins(),
    CAP_JS_WASM_CDN_ORIGIN,
  ];
  const uniqueConnect = [...new Set(connectSources)];

  const imgSources = ["'self'", 'data:', 'blob:', ...PRODUCTION_IMG_HOSTS];
  const frameSources = ["'self'", ...formbricksOrigins()];

  const parts = [
    joinDirective('default-src', ["'self'"]),
    joinDirective('base-uri', ["'self'"]),
    joinDirective('form-action', ["'self'"]),
    joinDirective('object-src', ["'none'"]),
    joinDirective('script-src', [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...formbricksOrigins(),
    ]),
    joinDirective('style-src', ["'self'", "'unsafe-inline'"]),
    joinDirective('img-src', imgSources),
    joinDirective('font-src', ["'self'", 'data:']),
    joinDirective('connect-src', uniqueConnect),
    joinDirective('media-src', ["'self'", 'blob:']),
    joinDirective('frame-src', frameSources),
    joinDirective('worker-src', ["'self'", 'blob:']),
  ];

  return `${parts.join('; ')};`;
}

export function buildMainSiteContentSecurityPolicy(): string {
  return `${buildFmWebCspDirectives()} frame-ancestors 'self';`;
}

export function buildEmbedContentSecurityPolicy(): string {
  return `${buildFmWebCspDirectives()} frame-ancestors *;`;
}