import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { parseHTML } from 'linkedom';
import type { StortingetSporsmal } from '@/lib/stortinget-sporsmal';
import { sectionTabTriggerClassName, sectionTabsRowClassName } from '@/components/dashboard/section-tabs';
import { SporsmalTypeTabs } from './sporsmal-type-tabs';
import { SporsmalDetailContent } from './sporsmal-detail-content';
import SporsmalList from './sporsmal-list';

Object.assign(globalThis, { React });
const router = {
  back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {},
};
const question: StortingetSporsmal = {
  id: 999999999,
  tittel: 'Syntetisk spørsmål om kollektivtransport',
  sporsmal: 'TEST - Hvordan kan kollektivtilbudet forbedres?',
  begrunnelse: 'TEST - Begrunnelse.',
  answer_text: 'TEST - Fullstendig svar.',
  status: 'besvart',
  sendt_dato: '2026-11-01T12:00:00+01:00',
  besvart_dato: '2026-11-07T12:00:00+01:00',
  sesjon_id: '2026-2027',
  sporsmal_fra: { id: 'fixture-rep', fornavn: 'Test', etternavn: 'Representant', parti: { id: 'fixture-party', navn: 'Testparti' } },
  sporsmal_til_minister_tittel: 'Testminister',
  besvart_av_minister_tittel: 'Testminister',
  emne_liste: [{ navn: 'Transport' }],
};
const second: StortingetSporsmal = { id: 999999998, tittel: 'Syntetisk spørsmål om fastlege', status: '1', sendt_dato: '2026-11-02T10:00:00+01:00' };

function renderFixture(node: ReactNode, query = '') {
  const markup = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: router },
    createElement(PathnameContext.Provider, { value: '/dashboard/sporsmal' },
      createElement(SearchParamsContext.Provider, { value: new URLSearchParams(query) }, node),
    ),
  ));
  return parseHTML(`<html><body>${markup}</body></html>`).document;
}

test('question-type route links keep session, one active and exact shared styles', () => {
  const doc = renderFixture(createElement(SporsmalTypeTabs, { activeType: 'sporretimesporsmal', sesjonId: '2025-2026' }));
  const nav = doc.querySelector('nav[aria-label="Spørsmålstyper"]')!;
  const links = [...nav.querySelectorAll('a')];
  assert.equal(nav.firstElementChild?.className, sectionTabsRowClassName);
  assert.deepEqual(links.map(x => x.getAttribute('href')), ['skriftligesporsmal', 'sporretimesporsmal', 'interpellasjoner'].map(type => '/dashboard/sporsmal?type=' + type + '&sesjonId=2025-2026'));
  assert.equal(nav.querySelectorAll('[aria-current="page"]').length, 1);
  assert.equal(links[1].className, sectionTabTriggerClassName(true));
  assert.equal(links[0].className, sectionTabTriggerClassName(false));
  assert.equal(links[2].className, sectionTabTriggerClassName(false));
  assert.equal(doc.querySelectorAll('[role="tablist"]').length, 0);
});

test('written question shows original source and metadata before full content', () => {
  const doc = renderFixture(createElement(SporsmalDetailContent, { question, type: 'skriftligesporsmal', sakId: 'fixture-case' }));
  const header = doc.querySelector('article header')!;
  assert.ok(header.textContent?.includes(question.tittel!));
  assert.ok(header.textContent?.includes('Besvart'));
  assert.ok(header.textContent?.includes('sesjon 2026-2027'));
  assert.equal(header.querySelector('a[href*="qnid"]')?.getAttribute('href'), 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=999999999');
  assert.equal(header.querySelector('a[href*="qnid"]')?.getAttribute('rel'), 'noopener noreferrer');
  assert.ok(header.querySelector('a[href="/dashboard/politikere/fixture-rep"]'));
  assert.ok(header.querySelector('a[href="/dashboard/sak/fixture-case"]'));
  const sections = [...doc.querySelectorAll('article > section')].map(x => x.getAttribute('aria-label'));
  assert.deepEqual(sections, ['Spørsmål', 'Begrunnelse', 'Svar', 'Emner']);
  assert.ok(doc.querySelector('[aria-label="Spørsmål"]')?.textContent?.includes(question.sporsmal!));
  assert.ok(doc.querySelector('[aria-label="Svar"]')?.textContent?.includes(question.answer_text!));
});

test('oral questions preserve exact referat, not a guessed written URL; retain followups', () => {
  const oral = { ...question, referat_id: 'refs-202627-11-01', followups: [{ speaker_name: 'Testspørsmål', text: 'TEST – replikk.' }] };
  for (const type of ['sporretimesporsmal', 'interpellasjoner'] as const) {
    const doc = renderFixture(createElement(SporsmalDetailContent, { question: oral, type, sakId: null }));
    assert.equal(doc.querySelector('a[href*="qnid"]'), null);
    assert.equal(doc.querySelector('a[href*="Referater/Stortinget/"]')?.getAttribute('href'), 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2026-2027/refs-202627-11-01/');
    assert.ok(doc.querySelector('[aria-label="Replikker og oppfølging"]')?.textContent?.includes('TEST – replikk.'));
  }
});

test('answer metadata does not manufacture missing answer, source or rationale', () => {
  const doc = renderFixture(createElement(SporsmalDetailContent,
    { question: { ...question, id: 'invalid-id', answer_text: undefined, begrunnelse: undefined }, type: 'skriftligesporsmal', sakId: null }));
  assert.equal(doc.querySelector('a[href*="qnid"]'), null);
  assert.equal(doc.querySelector('[aria-label="Begrunnelse"]'), null);
  assert.ok(doc.querySelector('[aria-label="Svar"]')?.textContent?.includes('registrert som besvart, men svarteksten er ikke tilgjengelig'));
});

test('loaded list retains query filtering, count, routes, and type navigation', () => {
  const makeList = () => createElement(SporsmalList, {
    sporsmal: [question, second], type: 'skriftligesporsmal', sesjonId: '2026-2027', sakBySporsmalId: { '999999999': 'fixture-case' },
  });
  const doc = renderFixture(makeList(), 'q=kollektivtransport&status=besvart&type=skriftligesporsmal&sesjonId=2026-2027');
  assert.equal(doc.querySelectorAll('nav[aria-label="Spørsmålstyper"]').length, 1);
  assert.equal(doc.querySelector('a[href="/dashboard/sporsmal/999999999"]')?.className.includes('min-h-11'), true);
  assert.equal(doc.querySelector('a[href="/dashboard/sporsmal/999999998"]'), null);
  assert.ok(doc.querySelector('a[href="/dashboard/sak/fixture-case"]'));
  assert.match(doc.body.textContent ?? '', /1 av 2 spørsmål/);
  assert.equal(doc.querySelector('[aria-label="Søk i spørsmål"]')?.getAttribute('value'), 'kollektivtransport');
  const empty = renderFixture(makeList(), 'q=ingenting-match');
  assert.ok(empty.body.textContent?.includes('Ingen spørsmål matcher filtrene'));
  assert.equal(empty.querySelectorAll('nav[aria-label="Spørsmålstyper"]').length, 1);
});
