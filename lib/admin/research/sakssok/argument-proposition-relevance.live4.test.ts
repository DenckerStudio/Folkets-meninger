import assert from 'node:assert/strict';
import { quoteTouchesPropositionSubject } from '@/lib/admin/research/sakssok/proposition-subject';
import { expandNorwegianToken } from '@/lib/admin/research/sakssok/norwegian-query';

const BOMPENGER_TOPIC = 'bompenger';
const FOSSIL_TOPIC = 'forbud mot fossilreklame';

assert.ok(
  expandNorwegianToken('bompenger').includes('bompengar'),
  'bokmål/nynorsk: bompenger → bompengar',
);

assert.equal(
  quoteTouchesPropositionSubject(
    'Dei som betalar bompengar på E6 mellom Ulsberg og Melhus skal ikkje betale for ei uferdig veg.',
    BOMPENGER_TOPIC,
  ),
  true,
);

assert.equal(
  quoteTouchesPropositionSubject(
    'Bompenger er nødvendig for å realisere viktige samferdselsprosjekter, men at den samlede bompengebelastningen ikke må bli urimelig.',
    BOMPENGER_TOPIC,
  ),
  true,
);

// fossilreklame — uttrekk skal ikke blokkeres av manglende emneord i sitat (ingen deterministisk filter i pipeline)
assert.equal(
  quoteTouchesPropositionSubject(
    'Formålet bryter altså grunnleggende med Norges klimaforpliktelser i Parisavtalen.',
    FOSSIL_TOPIC,
  ),
  false,
);
assert.equal(
  quoteTouchesPropositionSubject(
    'Et generelt forbud mot reklame for fossil energi, fossildrevne biler, fly- og cruisereiser vil være et inngripende tiltak med svært usikker klimaeffekt.',
    FOSSIL_TOPIC,
  ),
  true,
);

console.log('argument-proposition-relevance.live4.test.ts: ok');