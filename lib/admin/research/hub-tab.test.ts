import assert from 'node:assert/strict';
import { resolveResearchHubTab } from '@/lib/admin/research/hub-tab';

assert.equal(resolveResearchHubTab({}), 'oppfanget');
assert.equal(resolveResearchHubTab({ view: 'sakssok' }), 'sakssok');
assert.equal(resolveResearchHubTab({ view: 'temaer' }), 'temaer');
assert.equal(resolveResearchHubTab({ verktoy: 'ai-minne' }), 'ai-minne');
assert.equal(
  resolveResearchHubTab({}, { pathname: '/dashboard/admin/data/research/debate-utkast' }),
  'debatt',
);
assert.equal(
  resolveResearchHubTab({}, { pathname: '/dashboard/admin/data/research/argumentkart' }),
  'argumentkart',
);

console.log('hub-tab.test.ts: ok');