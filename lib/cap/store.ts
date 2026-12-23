type MemoryEntry = { expiresAt: number };

const memoryStore = new Map<string, MemoryEntry>();

function pruneMemory(now: number) {
  for (const [key, entry] of memoryStore) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(key);
    }
  }
}

async function callRpc<T>(fn: string, body: Record<string, unknown>): Promise<T | 'unavailable'> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return 'unavailable';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2_500);
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return 'unavailable';
    }
    const text = await res.text();
    if (!text) {
      return true as T;
    }
    return JSON.parse(text) as T;
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timeout);
  }
}

function issuedKey(tokenKey: string, scope: string | null): string {
  const scopePart = scope?.trim() || 'global';
  return `issued:${scopePart}:${tokenKey}`;
}

/** Claim a challenge JWT signature (replay guard during redeem). */
export async function claimCapChallengeNonce(sigHex: string, ttlMs: number): Promise<boolean> {
  const key = `nonce:${sigHex}`;
  const ttlSeconds = Math.max(1, Math.ceil(ttlMs / 1000));

  const claimed = await callRpc<boolean>('cap_claim_single_use_key', {
    p_key: key,
    p_ttl_seconds: ttlSeconds,
  });
  if (claimed !== 'unavailable') {
    return claimed === true;
  }

  const now = Date.now();
  pruneMemory(now);
  if (memoryStore.has(key)) {
    return false;
  }
  memoryStore.set(key, { expiresAt: now + ttlMs });
  return true;
}

/** Persist an issued redeem token until expiry. */
export async function storeCapIssuedToken(
  tokenKey: string,
  ttlMs: number,
  scope: string | null,
): Promise<void> {
  const key = issuedKey(tokenKey, scope);
  const ttlSeconds = Math.max(1, Math.ceil(ttlMs / 1000));

  const stored = await callRpc<true>('cap_store_single_use_key', {
    p_key: key,
    p_ttl_seconds: ttlSeconds,
  });
  if (stored !== 'unavailable') {
    return;
  }

  const now = Date.now();
  memoryStore.set(key, { expiresAt: now + ttlMs });
}

/** Consume a previously issued redeem token (single use). */
export async function consumeCapIssuedToken(
  tokenKey: string,
  scope: string | null,
): Promise<boolean> {
  const key = issuedKey(tokenKey, scope);

  const consumed = await callRpc<boolean>('cap_consume_single_use_key', {
    p_key: key,
  });
  if (consumed !== 'unavailable') {
    return consumed === true;
  }

  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || entry.expiresAt <= now) {
    return false;
  }
  memoryStore.delete(key);
  return true;
}