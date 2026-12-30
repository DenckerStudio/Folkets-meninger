import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { parseHTML } from 'linkedom';

import {
  BRANDING_POWERED_BY_TEXT_NODE_EN,
  BRANDING_POWERED_BY_TEXT_NODE_NB,
  FORMBRICKS_MODAL_ROOT_SELECTOR,
  FORMBRICKS_UI_ARIA_NB,
  FORMBRICKS_UI_LITERAL_NB,
  translateFormbricksUiLiteral,
} from '@/lib/formbricks/modal-ui-nb-strings';
import {
  attachFormbricksModalNorwegianObserver,
  detachFormbricksModalNorwegianObserver,
  localizeFormbricksModalRoot,
} from '@/lib/formbricks/modal-ui-nb';

type DomGlobals = {
  document: Document;
  window: Window & typeof globalThis;
};

const saved: Partial<typeof globalThis> = {};

function installLinkedom(html: string): DomGlobals {
  const { document, window } = parseHTML(html);
  saved.document = globalThis.document;
  saved.window = globalThis.window;
  saved.MutationObserver = globalThis.MutationObserver;
  saved.requestAnimationFrame = globalThis.requestAnimationFrame;
  saved.cancelAnimationFrame = globalThis.cancelAnimationFrame;

  globalThis.document = document as unknown as Document;
  globalThis.window = window as unknown as Window & typeof globalThis;
  globalThis.MutationObserver = window.MutationObserver;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = window.setTimeout(() => cb(performance.now()), 0);
    return id as unknown as number;
  };
  window.cancelAnimationFrame = (id: number) => {
    window.clearTimeout(id);
  };

  return { document: document as unknown as Document, window: window as Window & typeof globalThis };
}

function restoreGlobals(): void {
  if (saved.document !== undefined) globalThis.document = saved.document;
  if (saved.window !== undefined) globalThis.window = saved.window;
  if (saved.MutationObserver !== undefined) globalThis.MutationObserver = saved.MutationObserver;
  if (saved.requestAnimationFrame !== undefined) {
    globalThis.requestAnimationFrame = saved.requestAnimationFrame;
  }
  if (saved.cancelAnimationFrame !== undefined) {
    globalThis.cancelAnimationFrame = saved.cancelAnimationFrame;
  }
}

for (const [en, nb] of FORMBRICKS_UI_LITERAL_NB) {
  assert.equal(translateFormbricksUiLiteral(en), nb, `literal ${en}`);
}
assert.equal(translateFormbricksUiLiteral('  Required  '), '  Påkrevd  ');

test('split branding: «Powered by » tekstnode → «Drevet av »', () => {
  const { document } = installLinkedom('<html><body></body></html>');
  try {
    const root = document.createElement('div');
    root.id = 'formbricks-modal-container';
    root.innerHTML = '<p>Powered by <b><span>Formbricks</span></b></p>';
    localizeFormbricksModalRoot(root);

    const paragraph = root.querySelector('p')!;
    assert.equal(paragraph.childNodes[0].textContent, BRANDING_POWERED_BY_TEXT_NODE_NB);
    assert.equal(paragraph.querySelector('span')?.textContent, 'Formbricks');
    assert.equal(paragraph.textContent, 'Drevet av Formbricks');
  } finally {
    restoreGlobals();
  }
});

test('localize oversetter kun innenfor modal-root', () => {
  const { document } = installLinkedom('<html><body></body></html>');
  try {
    const outside = document.createElement('p');
    outside.textContent = 'Required';
    document.body.appendChild(outside);

    const root = document.createElement('div');
    root.id = 'formbricks-modal-container';
    root.innerHTML = '<p>Required</p>';
    document.body.appendChild(root);

    localizeFormbricksModalRoot(root);

    assert.equal(outside.textContent, 'Required');
    assert.equal(root.querySelector('p')?.textContent, 'Påkrevd');
  } finally {
    restoreGlobals();
  }
});

test('observer: ny modal-container etter recreate', async () => {
  const { document, window } = installLinkedom('<html><body></body></html>');
  try {
    const waitRaf = async () => {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    };

    attachFormbricksModalNorwegianObserver(7);

    const first = document.createElement('div');
    first.id = 'formbricks-modal-container';
    first.innerHTML =
      '<p>Powered by <b><span>Formbricks</span></b></p><button aria-label="Close survey">×</button>';
    document.body.appendChild(first);
    await waitRaf();

    const firstParagraph = first.querySelector('p')!;
    assert.equal(firstParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TEXT_NODE_NB);
    assert.equal(first.querySelector('button')?.getAttribute('aria-label'), FORMBRICKS_UI_ARIA_NB[0][1]);

    first.remove();
    await waitRaf();

    const second = document.createElement('div');
    second.id = 'formbricks-modal-container';
    second.innerHTML = '<p>Powered by <b><span>Formbricks</span></b></p>';
    document.body.appendChild(second);
    await waitRaf();

    const secondParagraph = second.querySelector('p')!;
    assert.equal(secondParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TEXT_NODE_NB);
    assert.notEqual(secondParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TEXT_NODE_EN);
  } finally {
    detachFormbricksModalNorwegianObserver();
    restoreGlobals();
  }
});

test('teardown kobler fra body- og modal-observers', async () => {
  const { document, window } = installLinkedom('<html><body></body></html>');
  try {
    const waitRaf = async () => {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    };

    const root = document.createElement('div');
    root.id = 'formbricks-modal-container';
    root.innerHTML = '<p>Required</p>';
    document.body.appendChild(root);

    attachFormbricksModalNorwegianObserver(3);
    await waitRaf();
    assert.equal(root.querySelector('p')?.textContent, 'Påkrevd');

    detachFormbricksModalNorwegianObserver();
    root.querySelector('p')!.textContent = 'Required';

    const extra = document.createElement('div');
    extra.id = 'formbricks-modal-container';
    extra.innerHTML = '<p>Required</p>';
    document.body.appendChild(extra);
    await waitRaf();
    assert.equal(extra.querySelector('p')?.textContent, 'Required', 'ingen aktiv observer etter teardown');
  } finally {
    detachFormbricksModalNorwegianObserver();
    restoreGlobals();
  }
});

beforeEach(() => {
  detachFormbricksModalNorwegianObserver();
});

afterEach(() => {
  detachFormbricksModalNorwegianObserver();
});