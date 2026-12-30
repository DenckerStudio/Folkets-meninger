'use client';

import {
  FORMBRICKS_MODAL_ROOT_SELECTOR,
  FORMBRICKS_UI_ARIA_NB,
  translateFormbricksUiLiteral,
} from '@/lib/formbricks/modal-ui-nb-strings';

let activeGeneration = -1;
let modalObserver: MutationObserver | null = null;
let modalHostWatcher: MutationObserver | null = null;
let rafId: number | null = null;

function canUseDom(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function findModalRoot(): Element | null {
  return document.querySelector(FORMBRICKS_MODAL_ROOT_SELECTOR);
}

export function localizeFormbricksModalRoot(root: Element): void {
  for (const [en, nb] of FORMBRICKS_UI_ARIA_NB) {
    root.querySelectorAll(`[aria-label="${en}"]`).forEach((node) => {
      node.setAttribute('aria-label', nb);
    });
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();
  while (textNode) {
    const raw = textNode.textContent ?? '';
    const trimmed = raw.trim();
    if (trimmed) {
      const translated = translateFormbricksUiLiteral(raw);
      if (translated !== raw) {
        textNode.textContent = translated;
      }
    }
    textNode = walker.nextNode();
  }
}

function scheduleLocalize(generation: number): void {
  if (!canUseDom() || generation !== activeGeneration) return;
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = null;
    if (generation !== activeGeneration) return;
    const root = findModalRoot();
    if (root) localizeFormbricksModalRoot(root);
  });
}

function observeModalRoot(generation: number, root: Element): void {
  modalObserver?.disconnect();
  modalObserver = new MutationObserver(() => {
    scheduleLocalize(generation);
  });
  modalObserver.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  localizeFormbricksModalRoot(root);
  scheduleLocalize(generation);
}

function startModalHostWatcher(generation: number): void {
  modalHostWatcher?.disconnect();
  modalHostWatcher = new MutationObserver(() => {
    if (generation !== activeGeneration) return;
    const root = findModalRoot();
    if (!root) return;
    modalHostWatcher?.disconnect();
    modalHostWatcher = null;
    observeModalRoot(generation, root);
  });
  modalHostWatcher.observe(document.body, { childList: true, subtree: true });
}

export function attachFormbricksModalNorwegianObserver(generation: number): void {
  if (!canUseDom()) return;
  detachFormbricksModalNorwegianObserver();

  activeGeneration = generation;
  const root = findModalRoot();
  if (root) {
    observeModalRoot(generation, root);
    return;
  }
  startModalHostWatcher(generation);
}

export function detachFormbricksModalNorwegianObserver(): void {
  activeGeneration = -1;
  if (rafId !== null && canUseDom()) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  modalObserver?.disconnect();
  modalObserver = null;
  modalHostWatcher?.disconnect();
  modalHostWatcher = null;
}