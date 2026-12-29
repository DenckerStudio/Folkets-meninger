import { lookupEurLexByCelex, searchEurLexByFullText } from '@/lib/eurlex/cellar-search';

async function main(): Promise<void> {
  const celexHit = await lookupEurLexByCelex('32016R0679');
  const fulltext = await searchEurLexByFullText('motor vehicle type approval', { limit: 5 });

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