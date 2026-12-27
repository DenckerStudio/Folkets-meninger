import assert from 'node:assert/strict';
import { buildSomeMotorIssueCorpus } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';

async function run() {
  const built = await buildSomeMotorIssueCorpus({
    id: '103102',
    title: 'Endringer i pensjonstrygd for fiskere',
    summary: 'Stortinget behandler endringer i pensjonsordningen.',
    detail_json: {
      henvisning: 'Prop. 133 L (2024-2025)',
      innstillingstekst: 'Innstilling fra komiteen om endringer i pensjonstrygd for fiskere.',
      komite: { navn: 'Arbeids- og sosialkomiteen' },
    },
  });

  assert.match(built.corpus, /103102/);
  assert.match(built.corpus, /Innstilling fra komiteen/);
  assert.match(built.corpus, /Arbeids- og sosialkomiteen/);
  assert.ok(built.suggestedLead.length > 20);

  const fossilTitle =
    'Innstilling fra energi- og miljøkomiteen om Representantforslag fra stortingsrepresentantene Frøya Skjold Sjursæther, Ingrid Liland, Siren Julianne Jensen og Oda Indgaard om å forby reklame for fossil energi';
  const fossil = await buildSomeMotorIssueCorpus({
    id: '999001',
    title: fossilTitle,
    summary: null,
    detail_json: {
      innstillingstekst: fossilTitle,
      korttittel:
        'Representantforslag om å forby reklame for fossil energi',
      komite: { navn: 'Energi- og miljøkomiteen' },
      sak_opphav: {
        forslagstiller_liste: [
          {
            fornavn: 'Frøya',
            etternavn: 'Sjursæther',
            parti: { navn: 'MDG' },
          },
          {
            fornavn: 'Ingrid',
            etternavn: 'Liland',
            parti: { navn: 'MDG' },
          },
          {
            fornavn: 'Siren Julianne',
            etternavn: 'Jensen',
            parti: { navn: 'MDG' },
          },
          {
            fornavn: 'Oda',
            etternavn: 'Indgaard',
            parti: { navn: 'MDG' },
          },
        ],
      },
    },
  });
  assert.match(fossil.suggestedLead, /forby reklame for fossil energi/i);
  assert.doesNotMatch(fossil.suggestedLead, /Innstilling fra energi- og miljøkomiteen om Representantforslag/i);
  assert.match(fossil.suggestedLead, /Representanter fra MDG|MDG/);

  console.log('lib/admin/publishing-studio/some-motor/issue-corpus.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});