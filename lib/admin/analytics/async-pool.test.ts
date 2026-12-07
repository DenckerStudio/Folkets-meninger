import assert from 'node:assert/strict';
import { mapWithConcurrency } from '@/lib/admin/analytics/async-pool';

async function main(): Promise<void> {
  let peak = 0;
  let active = 0;
  const items = Array.from({ length: 12 }, (_, i) => i);
  const results = await mapWithConcurrency(items, 6, async (value) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return value * 2;
  });

  assert.deepEqual(results, items.map((v) => v * 2));
  assert.ok(peak <= 6, `expected max concurrency 6, saw ${peak}`);
  assert.ok(peak >= 2, `expected some parallelism, saw ${peak}`);
}

main()
  .then(() => console.log('lib/admin/analytics/async-pool.test.ts: ok'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });