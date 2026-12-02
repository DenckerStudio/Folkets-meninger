import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LOCAL_AI_LABEL_TITLES } from '@/lib/admin/local-ai-hub/labels';
import {
  rejectLocalAiPrTask,
  type RejectLocalAiPrTaskLike,
} from '@/lib/admin/local-ai-hub/reject-pr-task';

const task: RejectLocalAiPrTaskLike = {
  labels: [
    { id: 3, title: LOCAL_AI_LABEL_TITLES.pr },
    { id: 99, title: 'annet' },
  ],
};

describe('rejectLocalAiPrTask', () => {
  it('lukker PR og bytter etikett til avvist', async () => {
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
  });

  it('rapporterer GitHub-feil', async () => {
    const baseDeps = {
      findTask: (id: number) => (id === 7 ? task : undefined),
      labelIdFor: (title: string) => (title === LOCAL_AI_LABEL_TITLES.avvist ? 10 : undefined),
      closePull: async () => ({ ok: false as const, error: 'rate limit' }),
      setLabels: async () => ({ ok: true as const }),
    };

    const githubFail = await rejectLocalAiPrTask(7, 42, baseDeps);
    assert.equal(githubFail.ok, false);
    assert.equal(githubFail.phase, 'github');
  });

  it('rapporterer Vikunja-feil', async () => {
    const baseDeps = {
      findTask: (id: number) => (id === 7 ? task : undefined),
      labelIdFor: (title: string) => (title === LOCAL_AI_LABEL_TITLES.avvist ? 10 : undefined),
      closePull: async () => ({ ok: true as const }),
      setLabels: async () => ({ ok: false as const, error: 'forbudt' }),
    };

    const vikunjaFail = await rejectLocalAiPrTask(7, 42, baseDeps);
    assert.equal(vikunjaFail.ok, false);
    assert.equal(vikunjaFail.phase, 'vikunja');
  });
});