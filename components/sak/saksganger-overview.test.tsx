import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SaksgangerOverview } from './saksganger-overview';
import { PartikartetEnighetskart } from '../partikartet/partikartet-enighetskart';

Object.assign(globalThis, { React });
const overview = renderToStaticMarkup(createElement(SaksgangerOverview, {
  saksganger: [
    { id: 'raw-flow-id', navn: 'Syntetisk behandling', saksgang_steg_liste: [
      { id: 'raw-step-2', navn: 'Syntetisk siste steg', steg_nummer: 2 },
      { id: 'raw-step-1', navn: 'Syntetisk første steg', steg_nummer: 1 },
    ] },
    { id: 'raw-no', navn: 'Eksempel uten steg' },
  ],
}));
assert.match(overview, /2 saksganger i datagrunnlaget/);
assert.match(overview, /Stegene viser ikke status for en bestemt sak/);
assert.match(overview, /https:\/\/data.stortinget.no\/eksport\/saksganger\?format=json/);
assert.ok(overview.indexOf('Syntetisk første steg') < overview.indexOf('Syntetisk siste steg'));
assert.match(overview, /Ingen registrerte steg i datagrunnlaget/);
assert.doesNotMatch(overview, /raw-flow-id|raw-step-1|raw-step-2/);
const renderMatrix = (matrix: Parameters<typeof PartikartetEnighetskart>[0]['matrix']) =>
  renderToStaticMarkup(createElement(PartikartetEnighetskart, {
    partyIds: ['A', 'H'], matrix, selectedA: 'A', selectedB: 'H', onSelectPair: () => {},
  }));
const missing = renderMatrix({});
assert.match(missing, /Sammenligningstall ikke tilgjengelige/);
assert.doesNotMatch(missing, /0 felles voteringer/);
const zero = renderMatrix({ 'A:H': { comparable: 0, agree: 0, agreementPercent: null } });
assert.match(zero, /For få felles voteringer \(0\)/);
assert.doesNotMatch(zero, /width:0%/);
const low = renderMatrix({ 'A:H': { comparable: 2, agree: 1, agreementPercent: null } });
assert.match(low, /For få felles voteringer \(2\)/);
assert.doesNotMatch(low, /width:50%/);
const valid = renderMatrix({ 'A:H': { comparable: 4, agree: 3, agreementPercent: 75 } });
assert.match(valid, /75 prosent enighet, 3 av 4 felles voteringer/);
assert.match(valid, /Enighet i 3 av 4 felles voteringer/);
assert.match(valid, /width:75%/);
assert.match(valid, /aria-pressed="true"/);
const invalid = renderMatrix({ 'A:H': { comparable: 4, agree: 3, agreementPercent: 99 } });
assert.match(invalid, /Sammenligningstall ikke tilgjengelige/);
assert.doesNotMatch(invalid, /99%/);
console.log('saksganger-overview.test.tsx: ok');
