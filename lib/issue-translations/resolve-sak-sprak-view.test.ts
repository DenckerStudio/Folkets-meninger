import assert from 'node:assert/strict';
import { pickPublishedIssueTranslations } from '@/lib/issue-translations/pick-published-translations';
import { resolveSakSprakView } from '@/lib/issue-translations/resolve-sak-sprak-view';

const originalBm = {
  heading: 'Bokmålstittel',
  officialTitle: null as string | null,
};

assert.deepEqual(
  resolveSakSprakView({
    requestedSprak: null,
    publishedNb: null,
    publishedNn: null,
    originalTitleDisplay: originalBm,
  }),
  {
    heading: 'Bokmålstittel',
    officialTitle: null,
    activeSprak: 'nb',
    showMachineTranslatedLabel: false,
    alternate: null,
  },
);

const { publishedNb: nbFromNn, publishedNn: nnFiltered } = pickPublishedIssueTranslations([
  { lang: 'nb', title: 'Bokmål frå nn', published: true },
  { lang: 'nn', title: 'Nynorsk original', published: false },
  { lang: 'en', title: 'English', published: true },
]);

assert.equal(nnFiltered, null);

assert.deepEqual(
  resolveSakSprakView({
    requestedSprak: null,
    publishedNb: nbFromNn,
    publishedNn: null,
    originalTitleDisplay: {
      heading: 'Nynorsk kort',
      officialTitle: 'Full nynorsk tittel',
    },
  }),
  {
    heading: 'Bokmål frå nn',
    officialTitle: 'Full nynorsk tittel',
    activeSprak: 'nb',
    showMachineTranslatedLabel: true,
    alternate: { sprak: 'nn', label: 'Se originalen (nynorsk)' },
  },
);

assert.deepEqual(
  resolveSakSprakView({
    requestedSprak: 'nn',
    publishedNb: nbFromNn,
    publishedNn: null,
    originalTitleDisplay: {
      heading: 'Nynorsk kort',
      officialTitle: 'Full nynorsk tittel',
    },
  }).heading,
  'Nynorsk kort',
);

const { publishedNn } = pickPublishedIssueTranslations([
  { lang: 'nn', title: 'Nynorsk oversettelse', published: true },
]);

assert.deepEqual(
  resolveSakSprakView({
    requestedSprak: 'nn',
    publishedNb: null,
    publishedNn,
    originalTitleDisplay: originalBm,
  }),
  {
    heading: 'Nynorsk oversettelse',
    officialTitle: null,
    activeSprak: 'nn',
    showMachineTranslatedLabel: true,
    alternate: { sprak: 'nb', label: 'Les på bokmål' },
  },
);

assert.deepEqual(
  resolveSakSprakView({
    requestedSprak: 'nn',
    publishedNb: null,
    publishedNn: null,
    originalTitleDisplay: originalBm,
  }).heading,
  'Bokmålstittel',
);

assert.deepEqual(pickPublishedIssueTranslations([]), {
  publishedNb: null,
  publishedNn: null,
});

console.log('lib/issue-translations/resolve-sak-sprak-view.test.ts: ok');