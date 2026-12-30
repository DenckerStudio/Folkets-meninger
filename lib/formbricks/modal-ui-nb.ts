'use client';

import {
  BRANDING_POWERED_BY_TRIM_EN,
  BRANDING_POWERED_BY_TRIM_NB,
  FORMBRICKS_BRANDING_PART_SELECTOR,
  FORMBRICKS_MODAL_ROOT_SELECTOR,
  FORMBRICKS_UI_ARIA_NB,
  translateFormbricksUiLiteral,
} from '@/lib/formbricks/modal-ui-nb-strings';

let activeGeneration = -1;
let modalHostWatcher: MutationObserver | null = null;
const modalRootObservers = new Map<Element, MutationObserver>();
let rafId: number | null = null;

/** Node.TEXT_NODE / NodeFilter.SHOW_TEXT — unngår global Node i enkelte test-VM-er. */
const DOM_TEXT_NODE = 3;
const DOM_FILTER_SHOW_TEXT = 4;

function canUseDom(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function findModalRoots(): Element[] {
  return Array.from(document.querySelectorAll(FORMBRICKS_MODAL_ROOT_SELECTOR));
}

function replaceTrimmedTextInNode(node: Node, trimmedEn: string, trimmedNb: string): void {
  if (node.nodeType !== DOM_TEXT_NODE) return;
  const raw = node.textContent ?? '';
  const trimmed = raw.trim();
  if (trimmed !== trimmedEn) return;
  const leading = raw.match(/^\s*/)?.[0] ?? '';
  const trailing = raw.match(/\s*$/)?.[0] ?? '';
  node.textContent = `${leading}${trimmedNb}${trailing}`;
}

function localizeFormbricksBranding(root: Element): void {
  for (const branding of root.querySelectorAll(FORMBRICKS_BRANDING_PART_SELECTOR)) {
    const walker = document.createTreeWalker(branding, DOM_FILTER_SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode) {
      replaceTrimmedTextInNode(textNode, BRANDING_POWERED_BY_TRIM_EN, BRANDING_POWERED_BY_TRIM_NB);
      textNode = walker.nextNode();
    }
  }
}

export function localizeFormbricksModalRoot(root: Element): void {
  localizeFormbricksBranding(root);

  for (const [en, nb] of FORMBRICKS_UI_ARIA_NB) {
    root.querySelectorAll(`[aria-label="${en}"]`).forEach((node) => {
      node.setAttribute('aria-label', nb);
    });
  }

  const walker = document.createTreeWalker(root, DOM_FILTER_SHOW_TEXT);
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

function disconnectModalRootObservers(): void {
  for (const observer of modalRootObservers.values()) {
    observer.disconnect();
  }
  modalRootObservers.clear();
}

function syncModalRootObservers(generation: number): void {
  if (generation !== activeGeneration) return;

  const liveRoots = findModalRoots();
  const liveSet = new Set(liveRoots);

  for (const [root, observer] of modalRootObservers) {
    if (!liveSet.has(root) || !root.isConnected) {
      observer.disconnect();
      modalRootObservers.delete(root);
    }
  }

  for (const root of liveRoots) {
    if (modalRootObservers.has(root)) continue;

    const observer = new MutationObserver(() => {
      scheduleLocalize(generation);
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    modalRootObservers.set(root, observer);
    localizeFormbricksModalRoot(root);
  }
}

function flushLocalize(generation: number): void {
  if (!canUseDom() || generation !== activeGeneration) return;
  syncModalRootObservers(generation);
  for (const root of modalRootObservers.keys()) {
    if (root.isConnected) localizeFormbricksModalRoot(root);
  }
}

function scheduleLocalize(generation: number): void {
  if (!canUseDom() || generation !== activeGeneration) return;
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = null;
    flushLocalize(generation);
  });
}

function ensureModalHostWatcher(generation: number): void {
  if (modalHostWatcher) return;

  modalHostWatcher = new MutationObserver(() => {
    scheduleLocalize(generation);
  });
  modalHostWatcher.observe(document.body, { childList: true, subtree: true });
}

export function attachFormbricksModalNorwegianObserver(generation: number): void {
  if (!canUseDom()) return;
  detachFormbricksModalNorwegianObserver();

  activeGeneration = generation;
  ensureModalHostWatcher(generation);
  flushLocalize(generation);
}

export function detachFormbricksModalNorwegianObserver(): void {
  activeGeneration = -1;
  if (rafId !== null && canUseDom()) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  disconnectModalRootObservers();
  modalHostWatcher?.disconnect();
  modalHostWatcher = null;
}