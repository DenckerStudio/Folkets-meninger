import assert from 'node:assert/strict';
import { buildStaticSitemapEntries } from '@/lib/sitemap/static-dashboard-routes';

const base = 'https://www.folkets-meninger.no';

function urls(entries: ReturnType<typeof buildStaticSitemapEntries>): string[] {
  return entries.map((entry) => entry.url);
}

const noneVisible = urls(
  buildStaticSitemapEntries(base, { folketsMeninger: false, innsikt: false }),
);
assert.equal(noneVisible.includes(`${base}/dashboard/folkets-meninger`), false);
assert.equal(noneVisible.includes(`${base}/dashboard/innsikt`), false);

const bothVisible = urls(
  buildStaticSitemapEntries(base, { folketsMeninger: true, innsikt: true }),
);
assert.ok(bothVisible.includes(`${base}/dashboard/folkets-meninger`));
assert.ok(bothVisible.includes(`${base}/dashboard/innsikt`));

const onlyFolk = urls(
  buildStaticSitemapEntries(base, { folketsMeninger: true, innsikt: false }),
);
assert.ok(onlyFolk.includes(`${base}/dashboard/folkets-meninger`));
assert.equal(onlyFolk.includes(`${base}/dashboard/innsikt`), false);

console.log('lib/sitemap/static-dashboard-routes.test.ts: ok');