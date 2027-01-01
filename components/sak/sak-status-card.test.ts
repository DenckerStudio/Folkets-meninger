import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SakStatusCard } from './sak-status-card';
import { buildSakStatusHighlight } from '@/lib/sak/sak-status-highlights';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

function render(status: 'pending' | 'closed', kortvedtak: string | null, vedtakstekst?: string) {
  return renderToStaticMarkup(React.createElement(SakStatusCard, {
    sakId: '123',
    highlight: buildSakStatusHighlight({
      sakId: '123',
      detail: null,
      treatmentStatus: status,
      linkedHearings: [],
      kortvedtak,
      vedtakstekst,
    }),
  }));
}

const pending = render('pending', 'Forslaget ble vedtatt.');
assert.match(pending, /Forslag og innstillinger er ikke endelige vedtak/);
assert.doesNotMatch(pending, /Utfall ifølge Stortingets tekst|Forslaget ble vedtatt/);

const conflicting = render('closed', 'Forslaget ble vedtatt.', 'Forslaget ble ikke vedtatt.');
assert.match(conflicting, /teksten gir ikke et entydig utfall/);
assert.doesNotMatch(conflicting, /Utfall ifølge Stortingets tekst/);
assert.match(conflicting, /Stortingets tekst:/);

const adopted = render('closed', 'Forslaget ble vedtatt.');
assert.match(adopted, /Utfall ifølge Stortingets tekst: Vedtatt/);
assert.match(adopted, /ikke meningene som registreres her/);
assert.match(adopted, /https:\/\/www\.stortinget\.no\//);
assert.match(adopted, /rel="noopener noreferrer"/);

console.log('sak-status-card.test.ts: ok');
