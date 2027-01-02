import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { parseHTML } from 'linkedom';
import type { PolitikerOversikt } from '@/lib/stortinget';
import type { PolitikerProfileData } from '@/lib/politiker-profile-data';
import { sectionTabTriggerClassName, sectionTabsRowClassName } from '@/components/dashboard/section-tabs';
import PolitikerProfileShell from './politiker-profile-shell';

Object.assign(globalThis, { React });

const rep: PolitikerOversikt = {
  id: 'fixture-only', fornavn: 'Test', etternavn: 'Politiker',
  parti: { id: 'fixture', navn: 'Eksempelpartiet' },
  fylke: { navn: 'Eksempelfylke' }, erRegjeringsmedlem: false, votes_count: 2,
};
const profile: PolitikerProfileData = {
  broughtUpSaker: [], saksordfoererSaker: [], allSaker: [],
  topicStats: [], sporsmalFra: [], sporsmalTil: [],
  sporsmalSesjonCount: 0, isPlatformVerified: false,
};
const router = {
  back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {},
};

function renderProfile(query: string) {
  const markup = renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: router },
      createElement(SearchParamsContext.Provider, { value: new URLSearchParams(query) },
        createElement(PolitikerProfileShell, {
          rep, profile, stemmerContent: createElement('p', null, 'Stemmer fra testdata'),
          mediaContent: createElement('p', null, 'Media fra testdata'),
        }),
      ),
    ),
  );
  return parseHTML(markup).document;
}

test('politician route links use the case tab styling and preserve all five routes', () => {
  const doc = renderProfile('');
  const nav = doc.querySelector('nav[aria-label="Politikerseksjoner"]')!;
  assert.ok(nav);
  assert.equal(doc.querySelectorAll('nav[aria-label="Politikerseksjoner"]').length, 1);
  assert.equal(nav.firstElementChild?.className, sectionTabsRowClassName);
  const links = Array.from(nav.querySelectorAll('a'));
  assert.equal(links.length, 5);
  assert.deepEqual(links.map(link => link.getAttribute('href')), ['oversikt', 'stemmer', 'sporsmal', 'saker', 'media'].map(tab => '/dashboard/politikere/fixture-only?tab=' + tab));
  assert.equal(links[0].getAttribute('aria-current'), 'page');
  assert.equal(links[0].className, sectionTabTriggerClassName(true));
  assert.ok(links.slice(1).every(link => !link.hasAttribute('aria-current') && link.className === sectionTabTriggerClassName(false)));
  assert.equal(nav.querySelectorAll('[role="tab"], [role="tablist"]').length, 0);
  assert.equal(links[1].querySelector('span.rounded-full')?.textContent, '2');
  assert.equal(links[2].querySelector('span.rounded-full'), null, 'zero counts stay unbadged');
});

test('direct and legacy route parameters resolve to one labelled region', () => {
  for (const [query, expected] of [['tab=oversikt', 'oversikt'], ['tab=stemmer', 'stemmer'], ['tab=sporsmal', 'sporsmal'], ['tab=saker', 'saker'], ['tab=media', 'media'],
    ['tab=forslag', 'saker'], ['tab=saksordfoerer', 'saker'], ['tab=temaer', 'saker'], ['tab=svar', 'sporsmal'], ['tab=unknown', 'oversikt']]) {
    const doc = renderProfile(query);
    const selected = doc.querySelector('nav[aria-label="Politikerseksjoner"] [aria-current="page"]')!;
    assert.ok(selected?.id.endsWith('-' + expected), query);
    assert.equal(doc.querySelectorAll('nav[aria-label="Politikerseksjoner"] [aria-current="page"]').length, 1);
    const panel = doc.querySelector('[role="region"][aria-labelledby="' + selected.id + '"]');
    assert.ok(panel, query);
    assert.equal(doc.querySelectorAll('[role="region"][id*="-panel-"]').length, 1);
  }
});
