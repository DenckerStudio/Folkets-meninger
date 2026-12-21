export class SsoNonceCache {
  private readonly seen = new Map<string, number>();

  constructor(private readonly nowMs: () => number = () => Date.now()) {}

  /** Returns false if nonce was already consumed. */
  consume(nonce: string, expiresAtSec: number): boolean {
    this.prune();
    if (this.seen.has(nonce)) {
      return false;
    }
    this.seen.set(nonce, expiresAtSec * 1000);
    return true;
  }

  prune(): void {
    const now = this.nowMs();
    for (const [nonce, expMs] of this.seen) {
      if (expMs <= now) {
        this.seen.delete(nonce);
      }
    }
  }

  size(): number {
    return this.seen.size;
  }
}

type GlobalWithNonceCache = typeof globalThis & {
  __fmCmsSsoNonceCache?: SsoNonceCache;
};

export function getGlobalSsoNonceCache(): SsoNonceCache {
  const g = globalThis as GlobalWithNonceCache;
  if (!g.__fmCmsSsoNonceCache) {
    g.__fmCmsSsoNonceCache = new SsoNonceCache();
  }
  return g.__fmCmsSsoNonceCache;
}