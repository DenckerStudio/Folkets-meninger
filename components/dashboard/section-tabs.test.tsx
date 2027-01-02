import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import {
  sectionTabsRowClassName,
  sectionTabsSurfaceClassName,
  sectionTabTriggerClassName,
} from './section-tabs';
import { SaksbriefJumpNav } from '@/components/sak/saksbrief-jump-nav';

Object.assign(globalThis, { React });

const base = 'relative inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors hover:text-brand';
const links = [
  { id: 'oversikt', label: 'Oversikt', href: '/dashboard/sak/fixture#saksbrief-sammendrag' },
  { id: 'dokumenter', label: 'Dokumenter', href: '/dashboard/sak/fixture?fane=dokumenter#saksbrief-dokumenter' },
];

test('shared styles preserve the case navigation visual contract and visible focus', () => {
  assert.equal(sectionTabsRowClassName, 'flex gap-4 overflow-x-auto scrollbar-thin sm:gap-6');
  assert.equal(sectionTabsSurfaceClassName, 'border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85');
  assert.equal(sectionTabTriggerClassName(true), base + ' border-brand text-brand');
  assert.equal(sectionTabTriggerClassName(false), base + ' border-transparent text-muted-foreground');
});

test('case entry point preserves one navigation, proper hrefs and active location', () => {
  const markup = renderToStaticMarkup(createElement(SaksbriefJumpNav, { links, initialTab: 'dokumenter' }));
  assert.equal((markup.match(/<nav /g) ?? []).length, 1);
  assert.match(markup, /<nav aria-label="Hopp til deler av saksbriefen" class="sticky sticky-below-site-header z-30 /);
  assert.ok(markup.includes(`class="${sectionTabsRowClassName}"`));
  assert.ok(markup.includes(`href="${links[0].href}" class="${sectionTabTriggerClassName(false)}"`));
  assert.ok(markup.includes(`href="${links[1].href}" aria-current="location" class="${sectionTabTriggerClassName(true)}"`));
  assert.equal((markup.match(/aria-current="location"/g) ?? []).length, 1);
  assert.doesNotMatch(markup, /role="tablist"|Hopp til seksjon/);
  assert.equal(renderToStaticMarkup(createElement(SaksbriefJumpNav, { links: links.slice(0, 1) })), '');
});
