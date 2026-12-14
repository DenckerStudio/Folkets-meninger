import assert from 'node:assert/strict';
import { appendResearchFixturePreview } from '@/lib/reddit-signals/preview';
import { routes } from '@/lib/routes';

const base = `${routes.adminResearch}?view=temaer`;
assert.equal(
  appendResearchFixturePreview(base, 'fixture'),
  `${base}&preview=fixture`,
);
assert.equal(appendResearchFixturePreview(routes.adminResearch, undefined), routes.adminResearch);

console.log('lib/reddit-signals/preview.test.ts: ok');