import assert from 'node:assert/strict';
import {
  applyAnswerIdsToAiThemes,
  buildFormbricksAnswerCatalog,
  markAiThemesSampleScope,
  summarizeFreeTextThemesDeterministic,
} from '@/lib/admin/formbricks/free-text-themes';

const answers = ['Nei', 'Boligpriser er for høye i Oslo', 'Boligpriser er for høye i Oslo', 'Trafikk'];
const catalog = buildFormbricksAnswerCatalog(answers);
assert.equal(catalog.length, 3);
assert.equal(catalog[0]?.id, 'a1');
assert.equal(catalog[1]?.id, 'a2');
assert.equal(catalog[2]?.id, 'a3');

const det = summarizeFreeTextThemesDeterministic(catalog.map((e) => e.text));
const boligTheme = det.find((row) => row.title.toLowerCase().includes('bolig'));
assert.ok(boligTheme);
assert.equal(boligTheme?.answerCount, 2);

const themed = applyAnswerIdsToAiThemes(
  [
    {
      title: 'Bolig',
      summary: 'Om bolig',
      exampleQuotes: ['Boligpriser er for høye i Oslo'],
      answerIds: ['a1', 'a2', 'a99'],
    },
    {
      title: 'Trafikk',
      summary: 'Om trafikk',
      exampleQuotes: ['Trafikk'],
      answerIds: ['a2', 'a3'],
    },
  ],
  catalog,
);
assert.equal(themed[0]?.answerCount, 2);
assert.equal(themed[1]?.answerCount, 1);

const emptyAi = applyAnswerIdsToAiThemes(
  [
    {
      title: 'Tom',
      summary: 'Uten tildeling',
      exampleQuotes: [],
      answerIds: [],
    },
  ],
  catalog,
);
assert.equal(emptyAi[0]?.answerCount, 0);

const scoped = markAiThemesSampleScope(
  [{ title: 'A', summary: 'B', exampleQuotes: [], answerCount: 3 }],
  40,
  120,
);
assert.equal(scoped[0]?.answerCountScope, 40);
assert.match(scoped[0]?.summary ?? '', /40 av 120/);

console.log('lib/admin/formbricks/free-text-themes.test.ts: ok');