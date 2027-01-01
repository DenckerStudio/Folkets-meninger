import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { ImageConfigContext } from 'next/dist/shared/lib/image-config-context.shared-runtime';
import { imageConfigDefault } from 'next/dist/shared/lib/image-config';
import PolitikereExplorer from './politikere-explorer';
import type { PolitikerOversikt } from '@/lib/stortinget';

Object.assign(globalThis,{React});
// Synthetic fixtures only. Image markup is rendered offline; no image or
// public profile requests, no private user data.
const known: PolitikerOversikt = { id:'KNOWN1', fornavn:'Eksempel', etternavn:'Kjent', fylke:{navn:'Oslo'}, parti:{id:'AP',navn:'Arbeiderpartiet'}, erRegjeringsmedlem:false, sporsmal_count:2 };
const unknown: PolitikerOversikt = { id:'UNKNOWN2', fornavn:'Eksempel', etternavn:'Ukjent', fylke:{navn:'Akershus'}, parti:{id:'UP',navn:'Ukjent eksempelparti'}, erRegjeringsmedlem:false };
const government: PolitikerOversikt = { id:'GOV3', fornavn:'Eksempel', etternavn:'Statsråd', fylke:{navn:'Regjeringen'}, parti:{id:'AP',navn:'Arbeiderpartiet'}, erRegjeringsmedlem:true, tittel:'Statsråd', departement:'Eksempeldepartementet' };
const config = {...imageConfigDefault, remotePatterns:[{protocol:'https' as const, hostname:'data.stortinget.no', pathname:'/**'}]};
function render(politikere:PolitikerOversikt[], party?:string) {
  return renderToStaticMarkup(createElement(ImageConfigContext.Provider,{value:config},
    createElement(SearchParamsContext.Provider,{value:new URLSearchParams(party ? {parti:party} : {})},
      createElement(PolitikereExplorer,{politikere})
    )
  ));
}

const full = render([known,unknown,government]);
assert.match(full,/Eksempel Kjent/);
assert.match(full,/Eksempel Ukjent/);
assert.match(full,/Eksempel Statsråd/);
assert.match(full,/href="\/dashboard\/politikere\/KNOWN1"/);
assert.match(full,/href="\/dashboard\/politikere\/UNKNOWN2"/);
assert.match(full,/href="\/dashboard\/politikere\/GOV3"/);
assert.match(full,/Ukjent eksempelparti/);
assert.match(full,/href="\/dashboard\/politikere\?parti=Ukjent%20eksempelparti"/);
assert.match(full,/arbeiderpartiet\.png/);
assert.doesNotMatch(full,/Mangler partilogo for|ukjent-eksempelparti\.png/);
assert.match(full,/3 politikere/);
assert.match(full,/aria-label="Søk i politikere"/);
assert.match(full,/min-h-11/);

const selected = render([known,unknown,government],unknown.parti.navn);
assert.match(selected,/Eksempel Ukjent/);
assert.match(selected,/href="\/dashboard\/politikere\/UNKNOWN2"/);
assert.match(selected,/1 politiker \(av 3 totalt\)/);
assert.doesNotMatch(selected,/Eksempel Kjent|Eksempel Statsråd|Mangler partilogo/);
assert.doesNotMatch(selected,/ukjent-eksempelparti\.png/);

const noMatches=render([known,unknown],'Ikke i kilden');
assert.match(noMatches,/Ingen politikere matcher søket/);
assert.match(noMatches,/Nullstill filtre/);
assert.doesNotMatch(noMatches,/Ingen politikere tilgjengelig/);
const empty=render([]);
assert.match(empty,/Ingen politikere tilgjengelig/);
assert.doesNotMatch(empty,/Ingen politikere matcher søket|Mangler partilogo/);
console.log('politikere-explorer.test.tsx: ok');
