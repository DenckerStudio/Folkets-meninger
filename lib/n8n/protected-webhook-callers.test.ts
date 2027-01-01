import assert from 'node:assert/strict';
import { triggerHearingInnspillWebhook } from '../trigger-hearing-innspill-webhook';
import { preparePipelineCatchup } from './pipeline-catchup';

async function run() {
  const envKeys = [
    'N8N_HEARING_INNSPILL_WEBHOOK_URL',
    'N8N_HEARING_INNSPILL_WEBHOOK_TOKEN',
    'N8N_PIPELINE_HEALTH_WEBHOOK_URL',
    'N8N_PIPELINE_HEALTH_WEBHOOK_TOKEN',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
  ] as const;
  const before = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  try {
    // Keep the catch-up independent of Supabase and any running workflow.
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    for (const key of envKeys.slice(0, 4)) delete process.env[key];
    assert.equal(triggerHearingInnspillWebhook({ synthetic: true }), false);
    assert.equal((await preparePipelineCatchup()).result.health, false);
    assert.equal(calls.length, 0);

    process.env.N8N_HEARING_INNSPILL_WEBHOOK_URL = 'https://n8n.example/webhook/hearing';
    process.env.N8N_PIPELINE_HEALTH_WEBHOOK_URL = 'https://n8n.example/webhook/health';

    // Sender must work during staged rollout before receiver auth is enabled.
    assert.equal(triggerHearingInnspillWebhook({ synthetic: true }), true);
    assert.equal((await preparePipelineCatchup()).result.health, true);
    assert.equal(calls.length, 2);
    for (const call of calls) {
      assert.equal(new Headers(call.init?.headers).get('X-FM-Webhook-Token'), null);
    }

    calls.length = 0;
    process.env.N8N_HEARING_INNSPILL_WEBHOOK_TOKEN = ' hearing-test-token ';
    process.env.N8N_PIPELINE_HEALTH_WEBHOOK_TOKEN = ' pipeline-test-token ';
    const body = { synthetic: true };
    assert.equal(triggerHearingInnspillWebhook(body), true);
    assert.equal((await preparePipelineCatchup()).result.health, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, process.env.N8N_HEARING_INNSPILL_WEBHOOK_URL);
    assert.equal(calls[1].url, process.env.N8N_PIPELINE_HEALTH_WEBHOOK_URL);
    assert.equal(calls[0].init?.body, JSON.stringify(body));
    assert.equal(calls[1].init?.body, '{}');
    assert.equal(new Headers(calls[0].init?.headers).get('X-FM-Webhook-Token'), 'hearing-test-token');
    assert.equal(new Headers(calls[1].init?.headers).get('X-FM-Webhook-Token'), 'pipeline-test-token');
    for (const call of calls) {
      assert.equal(call.init?.method, 'POST');
      assert.equal(call.init?.redirect, 'manual');
      assert.ok(call.init?.signal);
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of envKeys) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key];
    }
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
