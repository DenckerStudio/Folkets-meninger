import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { parseHTML } from 'linkedom';

import {
  BRANDING_POWERED_BY_TRIM_EN,
  BRANDING_POWERED_BY_TRIM_NB,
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

function appendSdkBranding(document: Document, parent: Element): { spaceNode: Text } {
  const branding = document.createElement('div');
  branding.setAttribute('data-fb-part', 'branding');
  const paragraph = document.createElement('p');
  paragraph.appendChild(document.createTextNode(BRANDING_POWERED_BY_TRIM_EN));
  const spaceNode = document.createTextNode(' ');
  paragraph.appendChild(spaceNode);
  const bold = document.createElement('b');
  const span = document.createElement('span');
  span.appendChild(document.createTextNode('Formbricks'));
  bold.appendChild(span);
  paragraph.appendChild(bold);
  branding.appendChild(paragraph);
  parent.appendChild(branding);
  return { spaceNode };
}

function appendModalRoot(document: Document, parent: ParentNode): HTMLElement {
  const root = document.createElement('div');
  root.id = 'formbricks-modal-container';
  parent.appendChild(root);
  return root;
}

for (const [en, nb] of FORMBRICKS_UI_LITERAL_NB) {
  assert.equal(translateFormbricksUiLiteral(en), nb, `literal ${en}`);
}
assert.equal(translateFormbricksUiLiteral('  Required  '), '  Påkrevd  ');

test('branding: separate «Powered by» + space nodes in [data-fb-part="branding"]', () => {
  const { document } = installLinkedom('<html><body></body></html>');
  try {
    const root = appendModalRoot(document, document.body);
    const { spaceNode } = appendSdkBranding(document, root);
    localizeFormbricksModalRoot(root);

    const branding = root.querySelector('[data-fb-part="branding"]')!;
    const paragraph = branding.querySelector('p')!;
    assert.equal(paragraph.childNodes[0].textContent, BRANDING_POWERED_BY_TRIM_NB);
    assert.equal(spaceNode.textContent, ' ');
    assert.equal(paragraph.querySelector('span')?.textContent, 'Formbricks');
    assert.equal(paragraph.textContent, 'Drevet av Formbricks');
  } finally {
    restoreGlobals();
  }
});

test('Survey Dialog og Survey progress (tekst + aria)', () => {
  const { document } = installLinkedom('<html><body></body></html>');
  try {
    const root = appendModalRoot(document, document.body);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Survey Dialog');
    dialog.appendChild(document.createTextNode('Survey Dialog'));
    root.appendChild(dialog);

    const progress = document.createElement('div');
    progress.setAttribute('aria-label', 'Survey progress');
    root.appendChild(progress);

    localizeFormbricksModalRoot(root);

    assert.equal(dialog.getAttribute('aria-label'), 'Undersøkelse');
    assert.equal(dialog.firstChild?.textContent, 'Undersøkelse');
    assert.equal(progress.getAttribute('aria-label'), 'Fremdrift i undersøkelsen');
  } finally {
    restoreGlobals();
  }
});

test('localize oversetter kun innenfor modal-root', () => {
  const { document } = installLinkedom('<html><body></body></html>');
  try {
    const outside = document.createElement('p');
    outside.appendChild(document.createTextNode('Required'));
    document.body.appendChild(outside);

    const root = appendModalRoot(document, document.body);
    const inner = document.createElement('p');
    inner.appendChild(document.createTextNode('Required'));
    root.appendChild(inner);

    localizeFormbricksModalRoot(root);

    assert.equal(outside.textContent, 'Required');
    assert.equal(inner.textContent, 'Påkrevd');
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

    const first = appendModalRoot(document, document.body);
    appendSdkBranding(document, first);
    const closeBtn = document.createElement('button');
    closeBtn.setAttribute('aria-label', 'Close survey');
    closeBtn.appendChild(document.createTextNode('×'));
    first.appendChild(closeBtn);
    await waitRaf();

    const firstParagraph = first.querySelector('[data-fb-part="branding"] p')!;
    assert.equal(firstParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TRIM_NB);
    assert.equal(closeBtn.getAttribute('aria-label'), FORMBRICKS_UI_ARIA_NB[0][1]);

    first.remove();
    await waitRaf();

    const second = appendModalRoot(document, document.body);
    appendSdkBranding(document, second);
    await waitRaf();

    const secondParagraph = second.querySelector('[data-fb-part="branding"] p')!;
    assert.equal(secondParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TRIM_NB);
    assert.notEqual(secondParagraph.childNodes[0].textContent, BRANDING_POWERED_BY_TRIM_EN);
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

    const root = appendModalRoot(document, document.body);
    const inner = document.createElement('p');
    inner.appendChild(document.createTextNode('Required'));
    root.appendChild(inner);

    attachFormbricksModalNorwegianObserver(3);
    await waitRaf();
    assert.equal(inner.textContent, 'Påkrevd');

    detachFormbricksModalNorwegianObserver();
    inner.textContent = 'Required';

    const extra = appendModalRoot(document, document.body);
    const extraInner = document.createElement('p');
    extraInner.appendChild(document.createTextNode('Required'));
    extra.appendChild(extraInner);
    await waitRaf();
    assert.equal(extraInner.textContent, 'Required', 'ingen aktiv observer etter teardown');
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