import assert from 'node:assert/strict';
import { collectArgumentsFromSources } from '@/lib/admin/research/sakssok/dossier-builder';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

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
  const longNeutral = hit(
    'EU kunngjør at Tesla får utvide FSD. '.repeat(20) +
      'Dette er beskrivende tekst uten tydelig for/mot-stilling.',
  );
  const { rawFor, rawAgainst, rawOther, extractionUnavailable } = await collectArgumentsFromSources(
    [longNeutral],
    'Selvkjørende biler i EU',
    'Bør selvkjørende biler tillates i EU?',
  );
  assert.equal(rawFor.length, 0);
  assert.equal(rawAgainst.length, 0);
  assert.equal(extractionUnavailable, true);

  console.log('lib/admin/research/sakssok/dossier-builder.arguments.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});