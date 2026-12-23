import type { GenerateChallengeOptions } from 'capjs-core';

/** Challenge parameters for a given widget action / scope. */
export function buildCapChallengeOptions(scope?: string): GenerateChallengeOptions {
  const base: GenerateChallengeOptions = {
    expiresMs: 10 * 60 * 1000,
    ...(scope ? { scope } : {}),
  };

  if (process.env.NODE_ENV === 'production') {
    return {
      ...base,
      instrumentation: true,
      behavior: true,
    };
  }

  return {
    ...base,
    instrumentation: false,
    behavior: false,
    hashwxDifficulty: 1,
    hashwxChallengeCount: 1,
    hashwxNoncesPerHash: 4_096,
  };
}