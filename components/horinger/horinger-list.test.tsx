import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import HoringerList from './horinger-list';
import type { StortingetHoring } from '@/lib/stortinget-horinger';

Object.assign(globalThis, { React });
const router: AppRouterInstance = {
  back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {},
};
const future = new Date(Date.now() + 86_400_000 * 2).toISOString();
const fixtures: StortingetHoring[] = [
  { id:'90001', horing_status:'Aktiv', innspillsfrist:future, horing_sak_info_liste:[{sak_tittel:'Test åpen høring'}] },
  { id:'90002', horing_status:'Avlyst', innspillsfrist:future, horing_sak_info_liste:[{sak_tittel:'Test avlyst høring'}] },
  { id:'90003', horing_status:'Planlagt', horing_sak_info_liste:[{sak_tittel:'Test planlagt høring'}] },
];
function render(status: string) {
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, {value:router},
    createElement(PathnameContext.Provider, {value:'/dashboard/horinger'},
      createElement(SearchParamsContext.Provider, {value:new URLSearchParams({status})},
        createElement(HoringerList, {hearings:fixtures}),
      )
    )
  ));
}
const open = render('apen');
assert.match(open,/aria-label="Høringsstatus"/);
assert.match(open,/aria-pressed="true"[^>]*>Aktive/);
assert.match(open,/Test åpen høring/);
assert.match(open,/Innspillsfrist:/);
assert.match(open,/href="\/dashboard\/horinger\/90001"/);
assert.doesNotMatch(open,/Test avlyst høring|Test planlagt høring|Filtrer på status/);
assert.match(open,/Filtrer på frist/);
assert.match(open,/Filtrer på komité/);
assert.match(open,/Sorter høringer/);
const cancelled = render('avlyst');
assert.match(cancelled,/aria-pressed="true"[^>]*>Avlyste/);
assert.match(cancelled,/Test avlyst høring/);
assert.match(cancelled,/Oppgitt frist:/);
assert.doesNotMatch(cancelled,/Frist om \d|Les og delta/);
const all = render('alle');
assert.equal((all.match(/data-dashboard-list-item/g) ?? []).length, 3);
assert.match(all,/Test planlagt høring/);
console.log('horinger-list.test.tsx: ok');
