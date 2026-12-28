import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildOfflineSakPayload, buildOfflineSakPublicContent } from '@/lib/pwa/offline-sak-public-content';
import { OFFLINE_SAK_MAX_RECENTS, upsertOfflineSakRecords } from '@/lib/pwa/offline-sak-records';

describe('offline sak public content', () => {
  it('bygger ren tekst fra offentlig sammendrag og vedtak', () => {
    const text = buildOfflineSakPublicContent({
      henvisning: 'Henvisning til komité',
      summary: {
        version: 2,
        narrative: 'Saken handler om stemmerett.',
        who_affected: 'Alle innbyggere',
        how_affected: 'Ny ordning',
        kostnad: '',
        forslag: ['Forslag A'],
        topic_cards: [],
        labels: [],
      },
      kortvedtak: '<p>Vedtatt enstemmig</p>',
    });
    assert.match(text, /Henvisning til komité/);
    assert.match(text, /stemmerett/);
    assert.match(text, /Forslag A/);
    assert.match(text, /Vedtak: Vedtatt enstemmig/);
  });

  it('returnerer null payload når innhold mangler', () => {
    assert.equal(
      buildOfflineSakPayload({ id: '1', title: 'Tittel', summary: null, kortvedtak: null }),
      null,
    );
  });
});

describe('offline sak record list', () => {
  it('flytter gjenåpnet sak til toppen uten duplikat', () => {
    const first = { id: 'a', title: 'A', content: 'x', openedAt: 100 };
    const second = { id: 'b', title: 'B', content: 'y', openedAt: 200 };
    const reopened = { id: 'a', title: 'A', content: 'x', openedAt: 300 };
    const next = upsertOfflineSakRecords([first, second], reopened);
    assert.deepEqual(
      next.map((row) => row.id),
      ['a', 'b'],
    );
    assert.equal(next[0]?.openedAt, 300);
  });

  it('holder maks antall saker', () => {
    const base = Array.from({ length: OFFLINE_SAK_MAX_RECENTS }, (_, index) => ({
      id: `id-${index}`,
      title: `Sak ${index}`,
      content: 'tekst',
      openedAt: index,
    }));
    const incoming = {
      id: 'ny',
      title: 'Ny',
      content: 'tekst',
      openedAt: 9_999,
    };
    const next = upsertOfflineSakRecords(base, incoming);
    assert.equal(next.length, OFFLINE_SAK_MAX_RECENTS);
    assert.equal(next[0]?.id, 'ny');
    assert.equal(next.some((row) => row.id === 'id-0'), false);
  });
});