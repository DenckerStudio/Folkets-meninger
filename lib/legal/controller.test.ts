import assert from 'node:assert/strict';
import { DATA_CONTROLLER, formatPublicResponsibleLine } from './controller';

assert.equal(DATA_CONTROLLER.responsibleName, 'Mathias Dencker');
assert.ok(
  DATA_CONTROLLER.privacyContactPath.includes('/innspill'),
  'privacy contact path should point at innspill',
);
assert.ok(
  DATA_CONTROLLER.privacyContactPath.includes('kategori=personvern'),
  'privacy contact path should preselect personvern category',
);
assert.match(formatPublicResponsibleLine(), /Mathias Dencker/);
assert.doesNotMatch(formatPublicResponsibleLine(), /kontakt@/i);
assert.doesNotMatch(formatPublicResponsibleLine(), /org\.nr/i);

console.log('legal/controller tests passed');