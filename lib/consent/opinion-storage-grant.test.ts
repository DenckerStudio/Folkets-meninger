import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isOpinionStorageGrant, OPINION_STORAGE_CONSENT_TEXT_VERSION } from './political-consent';
import { grantOpinionStorageConsent } from './service';

async function run() {
  const user = 'synthetic-user';
  const valid = { action: 'grant_storage', storage: true, expectedUserId: user };
  assert.equal(isOpinionStorageGrant(valid, user), true);
  for (const invalid of [null, {}, [], { ...valid, storage: false }, { ...valid, expectedUserId: 'other' }, { ...valid, profiling: true }, { ...valid, byokActivity: false }, { ...valid, action: 'withdraw_all' }]) {
    assert.equal(isOpinionStorageGrant(invalid, user), false);
  }
  const calls: unknown[] = [];
  const client = { rpc: async (...args: unknown[]) => { calls.push(args); return { error: null }; } } as unknown as SupabaseClient;
  await grantOpinionStorageConsent(client, user);
  assert.deepEqual(calls, [['record_political_consent', {
    p_user_id: user, p_purpose: 'political_storage', p_consent_text_version: OPINION_STORAGE_CONSENT_TEXT_VERSION,
  }]], 'granting storage must not modify optional purpose consents');
  const failure = { rpc: async () => ({ error: { message: 'unavailable' } }) } as unknown as SupabaseClient;
  await assert.rejects(grantOpinionStorageConsent(failure, user), /unavailable/);
  console.log('opinion-storage-grant.test.ts: ok');
}
void run().catch((err) => { console.error(err); process.exitCode = 1; });
