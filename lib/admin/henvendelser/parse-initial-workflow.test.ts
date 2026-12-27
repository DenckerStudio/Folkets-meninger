import assert from 'node:assert/strict';
import { parseHenvendelserInitialWorkflow } from '@/lib/admin/henvendelser/parse-initial-workflow';

assert.equal(parseHenvendelserInitialWorkflow({ workflow: 'ulest' }), 'ulest');
assert.equal(parseHenvendelserInitialWorkflow({ status: 'ny' }), 'ulest');
assert.equal(parseHenvendelserInitialWorkflow({ status: 'lest' }), 'under_arbeid');
assert.equal(parseHenvendelserInitialWorkflow({ status: 'besvart' }), 'lost');
assert.equal(parseHenvendelserInitialWorkflow({ status: 'ulest' }), 'all');
assert.equal(parseHenvendelserInitialWorkflow({}), 'all');

console.log('lib/admin/henvendelser/parse-initial-workflow.test.ts: ok');