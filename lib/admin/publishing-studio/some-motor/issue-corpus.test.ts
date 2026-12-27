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

  console.log('lib/admin/publishing-studio/some-motor/issue-corpus.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});