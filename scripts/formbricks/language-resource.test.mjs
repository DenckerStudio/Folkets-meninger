import assert from 'node:assert/strict';
import { test } from 'node:test';

import { languageCodeMatches, pickNbLanguageEntry } from './lib/language-resource.mjs';

test('languageCodeMatches: nb, no og kanoniske nb-NO / no-NO (case-insensitive)', () => {
  assert.equal(languageCodeMatches({ code: 'nb' }), true);
  assert.equal(languageCodeMatches({ code: 'no' }), true);
  assert.equal(languageCodeMatches({ code: 'nb-NO' }), true);
  assert.equal(languageCodeMatches({ code: 'no-NO' }), true);
  assert.equal(languageCodeMatches({ code: 'NB-NO' }), true);
  assert.equal(languageCodeMatches({ alias: 'nb' }), true);
  assert.equal(languageCodeMatches({ alias: 'nb-NO' }), true);
  assert.equal(languageCodeMatches({ code: 'en-US' }), false);
  assert.equal(languageCodeMatches({ code: 'de' }), false);
});

test('pick fra survey med nb-NO på languages[]', () => {
  const picked = pickNbLanguageEntry({
    languages: [
      {
        default: true,
        enabled: true,
        language: {
          id: 'lang_nb',
          workspaceId: 'ws_1',
          code: 'nb-NO',
          alias: 'nb',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      },
    ],
  });
  assert.equal(picked?.language?.code, 'nb-NO');
});