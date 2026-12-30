import assert from 'node:assert/strict';
import Module from 'node:module';
import type { Module as NodeModule } from 'node:module';

type ModuleWithLoad = typeof Module & {
  _load: (request: string, parent: NodeModule, isMain: boolean) => unknown;
};

const moduleWithLoad = Module as ModuleWithLoad;
const originalLoad = moduleWithLoad._load;

moduleWithLoad._load = function patchedLoad(
  request: string,
  parent: NodeModule,
  isMain: boolean,
) {
  if (request === 'server-only') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
}

function mockService(counts: { users: number; votes: number }) {
  const chain = (table: string) => ({
    select: () => ({
      gte: () => ({
        lte: async () => ({
          count: table === 'users' ? counts.users : counts.votes,
        }),
      }),
    }),
  });
  return { from: chain };
}

async function run() {
  const { loadNyhetsbrevWeekStats } = await import('@/lib/admin/nyhetsbrev/weekly-stats');
  const stats = await loadNyhetsbrevWeekStats(
    '2026-12-19T07:00:00.000Z',
    '2026-12-26T07:00:00.000Z',
    mockService({ users: 7, votes: 99 }) as never,
  );
  assert.equal(stats.newUsers, 7);
  assert.equal(stats.votesCast, 99);
  console.log('lib/admin/nyhetsbrev/weekly-stats.test.ts: ok');
}

run();