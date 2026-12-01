import assert from 'node:assert/strict';
import { LOCAL_AI_LABEL_TITLES } from '@/lib/admin/local-ai-hub/labels';
import { rejectLocalAiPrTask } from '@/lib/admin/local-ai-hub/reject-pr-task';
import type { VikunjaTask } from '@/lib/admin/local-ai-hub/vikunja-client';

const task: VikunjaTask = {
  id: 7,
  title: 'Oppgave',
  description: '',
  done: false,
  labels: [
    { id: 3, title: LOCAL_AI_LABEL_TITLES.pr },
    { id: 99, title: 'annet' },
  ],
};

let closed = false;
let appliedLabelIds: number[] = [];

const baseDeps = {
  findTask: (id: number) => (id === 7 ? task : undefined),
  labelIdFor: (title: string) => (title === LOCAL_AI_LABEL_TITLES.avvist ? 10 : undefined),
  closePull: async () => {
    closed = true;
    return { ok: true as const };
  },
  setLabels: async (_id: number, ids: number[]) => {
    appliedLabelIds = ids;
    return { ok: true as const };
  },
};

const ok = await rejectLocalAiPrTask(7, 42, baseDeps);
assert.equal(ok.ok, true);
assert.equal(closed, true);
assert.ok(appliedLabelIds.includes(10));
assert.ok(appliedLabelIds.includes(99));
assert.equal(appliedLabelIds.includes(3), false);

const githubFail = await rejectLocalAiPrTask(7, 42, {
  ...baseDeps,
  closePull: async () => ({ ok: false as const, error: 'rate limit' }),
});
assert.equal(githubFail.ok, false);
assert.equal(githubFail.phase, 'github');

const vikunjaFail = await rejectLocalAiPrTask(7, 42, {
  ...baseDeps,
  setLabels: async () => ({ ok: false as const, error: 'forbudt' }),
});
assert.equal(vikunjaFail.ok, false);
assert.equal(vikunjaFail.phase, 'vikunja');

console.log('lib/admin/local-ai-hub/reject-pr-task.test.ts: ok');