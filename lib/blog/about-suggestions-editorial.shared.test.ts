import assert from 'node:assert/strict';
import {
  buildDeterministicEditorialAboutSuggestions,
  buildEditorialContextDocument,
} from '@/lib/blog/about-suggestions-editorial.shared';
import type { AboutEditorialSignals } from '@/lib/blog/about-suggestions-editorial.types';
import { ABOUT_SUGGESTION_KEY_RE } from '@/lib/blog/about-suggestion-key-sanitize';

function mockSignals(overrides: Partial<AboutEditorialSignals> = {}): AboutEditorialSignals {
  const crossRef = {
    mediaByPolitician: new Map(),
    issuesById: new Map(),
    hearingsByIssue: new Map(),
    sporsmalByPolitician: new Map(),
    stanceTotalsByIssue: new Map(),
    opinionCountsByIssue: new Map(),
    pollVoteTotalsByIssue: new Map(),
  };
  return {
    hasLiveSignals: true,
    searchLogDataAvailable: false,
    topPoliticians7: [{ id: 'p1', path: '/dashboard/politikere/p1', pageviews: 90 }],
    topPoliticians30: [],
    topSaker7: [{ id: 's1', path: '/dashboard/sak/s1', pageviews: 120 }],
    topSaker30: [],
    topSearchQueries7: [],
    topSearchQueries30: [],
    politicianNames: new Map([['p1', 'Ola Nordmann']]),
    sakTitles: new Map([['s1', 'Test lovforslag']]),
    crossRef,
    ...overrides,
  };
}

const signals = mockSignals({
  crossRef: {
    mediaByPolitician: new Map([
      [
        'p1',
        [
          {
            episodeTitle: 'Debatt om helse',
            airDate: '2026-12-20T20:00:00Z',
            topic: 'Helse',
            summaryStance: 'Uenighet',
          },
        ],
      ],
    ]),
    issuesById: new Map(),
    hearingsByIssue: new Map([['s1', [{ id: 'h1', title: 'Komitehøring', tema: 'Helse' }]]]),
    sporsmalByPolitician: new Map([
      ['p1', [{ id: 'q1', title: 'Spørsmål om helse', datertDato: '2026-12-18' }]],
    ]),
    stanceTotalsByIssue: new Map([['s1', { for: 10, against: 4, abstain: 2, total: 14 }]]),
    opinionCountsByIssue: new Map([['s1', 3]]),
    pollVoteTotalsByIssue: new Map([['s1', 25]]),
  },
});

const doc = buildEditorialContextDocument(signals);
assert.match(doc, /Ola Nordmann/);
assert.match(doc, /2026-12-20/);
assert.match(doc, /Test lovforslag/);
assert.match(doc, /Komitehøring/);

const suggestions = buildDeterministicEditorialAboutSuggestions(signals, []);
assert.ok(suggestions.length >= 2);
assert.ok(suggestions.every((item) => item.source === 'trafikk'));
assert.ok(
  suggestions.some((item) => item.title.includes('mest besøkte politikere')),
);
assert.ok(
  suggestions.some((item) => item.title === 'Saken flest leser nå – og hva folk mener'),
);

const uppercasePoliticianSignals = mockSignals({
  topPoliticians7: [{ id: 'JGS', path: '/dashboard/politikere/JGS', pageviews: 55 }],
  politicianNames: new Map([['JGS', 'Testpolitiker']]),
});

const uppercaseSuggestions = buildDeterministicEditorialAboutSuggestions(
  uppercasePoliticianSignals,
  [],
);
const politicianSuggestion = uppercaseSuggestions.find((item) => item.key.includes('politikere'));
assert.ok(politicianSuggestion, 'forventet politiker-forslag');
assert.match(politicianSuggestion!.key, ABOUT_SUGGESTION_KEY_RE);
assert.equal(politicianSuggestion!.key, 'trafikk:politikere:jgs');
assert.doesNotMatch(politicianSuggestion!.key, /[A-Z]/);

const uppercaseSakSignals = mockSignals({
  topSaker7: [{ id: 'ES', path: '/dashboard/sak/ES', pageviews: 80 }],
  sakTitles: new Map([['ES', 'Sak med stor id']]),
  topPoliticians7: [],
});

const sakSuggestions = buildDeterministicEditorialAboutSuggestions(uppercaseSakSignals, []);
const sakSuggestion = sakSuggestions.find((item) => item.key.startsWith('trafikk:sak:'));
assert.ok(sakSuggestion);
assert.equal(sakSuggestion!.key, 'trafikk:sak:es');

console.log('lib/blog/about-suggestions-editorial.shared.test.ts ok');