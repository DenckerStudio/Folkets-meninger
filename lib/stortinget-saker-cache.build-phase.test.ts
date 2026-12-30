import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SakListItem } from '@/lib/stortinget';
import { getSakerWithCache } from '@/lib/stortinget-saker-cache';

const phaseSnapshot = process.env.NEXT_PHASE;
const supabaseUrlSnapshot = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKeySnapshot = process.env.SUPABASE_SERVICE_ROLE_KEY;

function restoreEnv() {
  if (phaseSnapshot === undefined) delete process.env.NEXT_PHASE;
  else process.env.NEXT_PHASE = phaseSnapshot;
  if (supabaseUrlSnapshot === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = supabaseUrlSnapshot;
  if (serviceKeySnapshot === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKeySnapshot;
}

function sampleItems(count: number): SakListItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(index + 1),
    title: `Sak ${index + 1}`,
    summary: '',
    category: 'Test',
    date: '2026-01-01',
    lastUpdatedAt: '2026-01-01T00:00:00.000Z',
    votes: { for: 0, against: 0, abstain: 0, total: 0 },
    status: 'pending',
    sakKind: 'lovforslag',
    henvisning: null,
    dokumentgruppe: null,
    votingOpen: true,
    votingDaysLeft: null,
  }));
}

const cacheSrc = readFileSync(join(process.cwd(), 'lib/stortinget-saker-cache.ts'), 'utf8');
assert.match(cacheSrc, /allowBuildDb\?: boolean/);
assert.match(
  cacheSrc,
  /if \(opts\?\.allowBuildDb\)[\s\S]*readSakerListFromDbUncached/,
);
assert.doesNotMatch(
  cacheSrc,
  /if \(opts\?\.allowBuildDb\)[\s\S]{0,400}refreshSakerListFromStortinget/,
);

void (async () => {
  process.env.NEXT_PHASE = 'phase-production-build';
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  let stortingetFetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('stortinget.no')) {
      stortingetFetchCalls += 1;
      return Promise.reject(new Error('Stortinget must not be called during build'));
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  let readDbCalls = 0;
  const injectedRead = async () => {
    readDbCalls += 1;
    return { items: sampleItems(3), stale: false };
  };

  assert.deepEqual(await getSakerWithCache(), []);
  assert.equal(readDbCalls, 0);
  assert.equal(stortingetFetchCalls, 0);

  const fromDb = await getSakerWithCache({
    allowBuildDb: true,
    _readDbUncached: injectedRead,
  });
  assert.equal(fromDb.length, 3);
  assert.equal(readDbCalls, 1);
  assert.equal(stortingetFetchCalls, 0);

  const onNull = await getSakerWithCache({
    allowBuildDb: true,
    _readDbUncached: async () => null,
  });
  assert.deepEqual(onNull, []);

  const onError = await getSakerWithCache({
    allowBuildDb: true,
    _readDbUncached: async () => {
      throw new Error('db read failed');
    },
  });
  assert.deepEqual(onError, []);

  globalThis.fetch = originalFetch;
  restoreEnv();
  console.log('lib/stortinget-saker-cache.build-phase.test.ts ok');
})().catch((error) => {
  restoreEnv();
  console.error(error);
  process.exit(1);
});