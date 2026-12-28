import assert from 'node:assert/strict';
import {
  classifyN8nWorkflowForDrift,
  isN8nFolderOrTagExcluded,
  isN8nFolketsMeningerFolderOrTag,
} from '@/lib/admin/drift/n8n-folkets-filter';

assert.equal(isN8nFolderOrTagExcluded('Mathias personlig workflows'), true);
assert.equal(isN8nFolderOrTagExcluded('FRID-IKS test workflows (personal)'), true);
assert.equal(isN8nFolderOrTagExcluded('Folkets Meninger'), false);

assert.equal(isN8nFolketsMeningerFolderOrTag('Folkets Meninger produksjon'), true);

assert.equal(
  classifyN8nWorkflowForDrift({
    folderName: 'Folkets Meninger',
    hasParentFolder: true,
    tags: [{ name: 'sync' }],
    foldersLoaded: true,
  }),
  'folkets_meninger',
);

assert.equal(
  classifyN8nWorkflowForDrift({
    folderName: 'Mathias personlig workflows',
    hasParentFolder: true,
    tags: [],
    foldersLoaded: true,
  }),
  'excluded',
);

assert.equal(
  classifyN8nWorkflowForDrift({
    folderName: null,
    hasParentFolder: true,
    tags: [],
    foldersLoaded: true,
  }),
  'unknown',
);

assert.equal(
  classifyN8nWorkflowForDrift({
    folderName: 'Folkets Meninger',
    hasParentFolder: true,
    tags: [],
    foldersLoaded: false,
  }),
  'folkets_meninger',
);

console.log('lib/admin/drift/n8n-folkets-filter.test.ts: ok');