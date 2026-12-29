import assert from 'node:assert/strict';
import { collectArgumentsFromSources } from '@/lib/admin/research/sakssok/dossier-builder';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const profile = createRelevanceProfile({
  corpusHays: ['selvkjørende biler debatt'],
  query: 'Selvkjørende biler i EU',
});

function hit(body: string): SakssokSourceHit {
  return {
    id: 'm1',
    title: 'Debatt',
    url: 'https://example.com/a',
    domain: 'example.com',
    snippet: body.slice(0, 120),
    bodyText: body,
    sourceType: 'media',
    publishedAt: '2025-06-01',
  };
}

async function run() {
  const neutral = await collectArgumentsFromSources(
    [hit('EU kunngjør at Tesla får utvide FSD. Ingen normative vurderinger her, bare fakta om markedet.')],
    'Selvkjørende biler i EU',
    profile,
  );
  assert.equal(neutral.rawFor.length, 0);
  assert.equal(neutral.rawAgainst.length, 0);

  const forOnly = await collectArgumentsFromSources(
    [
      hit(
        'Fagfolk mener at selvkjørende biler bør få strengere krav i EU før de godkjennes for privat trafikk på alle veier.',
      ),
    ],
    'Selvkjørende biler i EU',
    profile,
  );
  assert.equal(forOnly.rawFor.length, 1);
  assert.equal(forOnly.rawAgainst.length, 0);

  const againstOnly = await collectArgumentsFromSources(
    [
      hit(
        'Motstanderne advarer mot selvkjørende biler uten tilstrekkelig ansvarsregelverk og vil stoppe hurtiggodkjenning i EU.',
      ),
    ],
    'Selvkjørende biler i EU',
    profile,
  );
  assert.equal(againstOnly.rawAgainst.length, 1);
  assert.equal(againstOnly.rawFor.length, 0);

  console.log('lib/admin/research/sakssok/dossier-builder.arguments.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});