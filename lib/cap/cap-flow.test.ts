import assert from 'node:assert/strict';
import { generateChallenge, validateChallenge } from 'capjs-core';
import { verifyCapToken } from '@/lib/cap';
import { buildCapChallengeOptions } from '@/lib/cap/challenge-options';
import { getCapSecret } from '@/lib/cap/secret';
import { claimCapChallengeNonce, storeCapIssuedToken } from '@/lib/cap/store';
import { solveHashwxChallenge } from '@/lib/cap/solve-hashwx';

async function redeemNewsletterChallenge() {
  const secret = getCapSecret();
  const challenge = await generateChallenge(secret, buildCapChallengeOptions('newsletter'));
  assert.equal('format' in challenge && challenge.format, 2);
  if (!('challenges' in challenge)) {
    assert.fail('expected format-2 challenge');
  }

  const solutions = [];
  for (const entry of challenge.challenges) {
    if (entry.protocol === 'hashwx') {
      const payload = entry.payload as { c: string; d: number; n: number };
      const solved = await solveHashwxChallenge(payload);
      assert.ok(solved, 'hashwx solution');
      solutions.push({ nonce: solved.nonce });
    } else {
      assert.fail(`unexpected protocol ${entry.protocol}`);
    }
  }

  const result = await validateChallenge(
    secret,
    { token: challenge.token, solutions },
    {
      consumeNonce: claimCapChallengeNonce,
    },
  );
  assert.equal(result.success, true);
  if (!result.success) {
    return null;
  }
  assert.ok(result.tokenKey);
  const ttlMs = Math.max(1, result.expires - Date.now());
  await storeCapIssuedToken(result.tokenKey, ttlMs, result.scope);
  return result.token;
}

async function run() {
  const token = await redeemNewsletterChallenge();
  assert.ok(token);

  const first = await verifyCapToken(token, { scope: 'newsletter' });
  assert.equal(first.ok, true);

  const replay = await verifyCapToken(token, { scope: 'newsletter' });
  assert.equal(replay.ok, false);
  if (!replay.ok) {
    assert.equal(replay.reason, 'replay');
  }

  console.log('lib/cap/cap-flow.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});