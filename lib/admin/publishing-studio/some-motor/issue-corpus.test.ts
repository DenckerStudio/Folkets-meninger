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
  const fossilDetail = {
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
  };
  const fossil = await buildSomeMotorIssueCorpus({
    id: '999001',
    title: fossilTitle,
    summary: null,
    detail_json: fossilDetail,
  });
  assert.match(fossil.suggestedLead, /forby reklame for fossil energi/i);
  assert.doesNotMatch(fossil.suggestedLead, /Innstilling fra energi- og miljøkomiteen om Representantforslag/i);
  assert.match(fossil.suggestedLead, /Representanter fra MDG|MDG/);

  const plannedVote = await buildSomeMotorIssueCorpus({
    id: '200431',
    title: fossilTitle,
    summary: null,
    detail_json: fossilDetail,
    voting_closes_at: '2027-01-07T23:59:59Z',
  });
  assert.match(plannedVote.corpus, /Planlagt votering i Stortinget: 7\. januar 2027/);
  assert.doesNotMatch(plannedVote.corpus, /8\. januar 2027/);

  console.log('lib/admin/publishing-studio/some-motor/issue-corpus.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});