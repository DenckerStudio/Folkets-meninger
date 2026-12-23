const DEV_FALLBACK_SECRET = 'fm-cap-dev-only-not-for-production';

/** Runtime-only Cap HMAC secret (never read at module init for builds). */
export function getCapSecret(): string {
  const fromEnv = process.env.CAP_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('CAP_SECRET is not configured');
  }

  return DEV_FALLBACK_SECRET;
}

export function tryGetCapSecret(): string | null {
  try {
    return getCapSecret();
  } catch {
    return null;
  }
}