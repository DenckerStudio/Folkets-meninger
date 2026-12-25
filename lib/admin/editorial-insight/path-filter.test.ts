import assert from 'node:assert/strict';
import {
  classifyInsightContentPath,
  isConcreteInsightContentPath,
  isExcludedInsightPath,
} from '@/lib/admin/editorial-insight/path-filter';
import { routes } from '@/lib/routes';

assert.equal(isExcludedInsightPath('/'), true);
assert.equal(isExcludedInsightPath(routes.innspill), true);
assert.equal(isExcludedInsightPath(routes.saker), true);
assert.equal(isExcludedInsightPath('/dashboard/saker'), true);
assert.equal(isExcludedInsightPath('/dashboard/sak/12345'), false);
assert.equal(isConcreteInsightContentPath('/dashboard/sak/12345'), true);
assert.equal(isExcludedInsightPath('/dashboard/admin/innsikt'), true);
assert.equal(isExcludedInsightPath('/api/admin/foo'), true);

assert.equal(isConcreteInsightContentPath('/blogg/klima-2025'), true);
assert.equal(isConcreteInsightContentPath('/dashboard/sak/12345'), true);
assert.equal(isConcreteInsightContentPath('/begreper/stortinget'), true);
assert.equal(isConcreteInsightContentPath('/innspill'), false);
assert.equal(isConcreteInsightContentPath('/dashboard/politikere'), false);

assert.equal(classifyInsightContentPath('/blogg/test-slug'), 'blogg');
assert.equal(classifyInsightContentPath('/dashboard/politikere/abc'), 'politiker');

console.log('lib/admin/editorial-insight/path-filter.test.ts: ok');