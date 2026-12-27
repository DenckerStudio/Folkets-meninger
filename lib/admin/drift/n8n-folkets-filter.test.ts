import assert from 'node:assert/strict';
import {
  isN8nFolderExcluded,
  isN8nWorkflowExcluded,
} from '@/lib/admin/drift/n8n-folkets-filter';

assert.equal(isN8nFolderExcluded('Personlig'), true);
assert.equal(isN8nFolderExcluded('FRID IKS'), true);
assert.equal(isN8nFolderExcluded('Folkets Meninger'), false);

assert.equal(
  isN8nWorkflowExcluded({ folderName: 'Folkets Meninger', tags: [{ name: 'sync' }] }),
  false,
);
assert.equal(
  isN8nWorkflowExcluded({ folderName: 'Personlig', tags: [] }),
  true,
);

console.log('lib/admin/drift/n8n-folkets-filter.test.ts: ok');