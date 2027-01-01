import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OpinionStorageConsent } from './opinion-storage-consent';

const output = renderToStaticMarkup(createElement(OpinionStorageConsent, {
  userId: 'synthetic', onAccepted: () => {}, onCancel: () => {},
}));
assert.match(output, /Publiserte meninger og svar kan være synlige offentlig/);
assert.match(output, /Dette publiserer ikke meningen eller innspillet/);
assert.match(output, /Dette endrer ikke valgene dine for valgomat eller AI/);
assert.equal((output.match(/type="checkbox"/g) ?? []).length, 1);
assert.doesNotMatch(output, /<form|type="submit"|checked=""/);
assert.match(output, /<button type="button" disabled=""/);
console.log('opinion-storage-consent.test.tsx: ok');
