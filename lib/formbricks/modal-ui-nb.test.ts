import assert from 'node:assert/strict';
import {
  FORMBRICKS_UI_ARIA_NB,
  FORMBRICKS_UI_LITERAL_NB,
  translateFormbricksUiLiteral,
} from '@/lib/formbricks/modal-ui-nb-strings';
import {
  attachFormbricksModalNorwegianObserver,
  detachFormbricksModalNorwegianObserver,
  localizeFormbricksModalRoot,
} from '@/lib/formbricks/modal-ui-nb';

for (const [en, nb] of FORMBRICKS_UI_LITERAL_NB) {
  assert.equal(translateFormbricksUiLiteral(en), nb, `literal ${en}`);
}

assert.equal(translateFormbricksUiLiteral('  Required  '), '  Påkrevd  ');

if (typeof document !== 'undefined') {
  const root = document.createElement('div');
  root.innerHTML =
    '<p>Required</p><span>Powered by Formbricks</span><button aria-label="Close survey">×</button>';
  localizeFormbricksModalRoot(root);
  assert.equal(root.querySelector('p')?.textContent, 'Påkrevd');
  assert.equal(root.querySelector('span')?.textContent, 'Drevet av Formbricks');
  assert.equal(
    root.querySelector('button')?.getAttribute('aria-label'),
    FORMBRICKS_UI_ARIA_NB[0][1],
  );

  const disconnectCounts: number[] = [];
  const OriginalObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    observe() {
      // noop
    }
    disconnect() {
      disconnectCounts.push(1);
    }
    takeRecords() {
      return [];
    }
  } as unknown as typeof MutationObserver;

  attachFormbricksModalNorwegianObserver(1);
  detachFormbricksModalNorwegianObserver();
  assert.ok(disconnectCounts.length >= 1);
  globalThis.MutationObserver = OriginalObserver;
}

console.log('lib/formbricks/modal-ui-nb.test.ts: ok');