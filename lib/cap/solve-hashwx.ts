import { hashwxHash, hashwxReady, hashwxSeed, hashwxTarget } from 'capjs-core';

function hexToBytes(hex: string, expectedLength: number): Uint8Array | null {
  if (hex.length !== expectedLength * 2 || !/^[0-9a-f]*$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(expectedLength);
  for (let i = 0; i < expectedLength; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Brute-force a single HashWX challenge (used in tests and tooling). */
export async function solveHashwxChallenge(payload: {
  c: string;
  d: number;
  n: number;
}): Promise<{ nonce: number } | null> {
  const challenge = hexToBytes(payload.c, 32);
  if (!challenge) {
    return null;
  }
  const noncesPerHash = payload.n;
  if (!Number.isInteger(noncesPerHash) || noncesPerHash < 1) {
    return null;
  }

  const state = await hashwxReady();
  const target = hashwxTarget(payload.d);
  const maxNonce = BigInt(noncesPerHash) * BigInt(64);

  for (let nonce = BigInt(0); nonce < maxNonce; nonce += BigInt(1)) {
    const block = nonce / BigInt(noncesPerHash);
    const seed = hashwxSeed(challenge, block);
    if (hashwxHash(state, seed, nonce) <= target) {
      return { nonce: Number(nonce) };
    }
  }
  return null;
}