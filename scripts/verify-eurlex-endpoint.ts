import { lookupEurLexByCelex, searchEurLexByFullText } from '@/lib/eurlex/cellar-search';

async function main(): Promise<void> {
  const celexHit = await lookupEurLexByCelex('32019R2144');
  const fulltext = await searchEurLexByFullText('automated driving', { limit: 8 });

  console.log(
    JSON.stringify(
      {
        celexLookup: celexHit,
        fullText: { hits: fulltext.hits.length, error: fulltext.error },
        sampleHit: fulltext.hits[0] ?? null,
      },
      null,
      2,
    ),
  );
}

void main();