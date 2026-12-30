import assert from 'node:assert/strict';
import { argumentQuoteAddressesProposition } from '@/lib/admin/research/sakssok/argument-proposition-relevance';

const BOMPENGER_PROP = 'Er du for eller mot bompenger?';
const BOMPENGER_TOPIC = 'bompenger';

const TESLA_PROP = 'Bør Tesla FSD godkjennes i Norge?';
const TESLA_TOPIC = 'Tesla FSD godkjenning i Norge';

const FOSSIL_PROP = 'Bør det innføres forbud mot reklame for fossil energi?';
const FOSSIL_TOPIC = 'forbud mot fossilreklame';

function accepts(quote: string, proposition: string, problem: string): boolean {
  return argumentQuoteAddressesProposition({
    quote,
    argumentProposition: proposition,
    problemStatement: problem,
  });
}

// live4 bompenger — veiprosjekt uten bompengeord (skal fjernes)
assert.equal(
  accepts(
    'E6 Ulsberg–Melhus er en viktig del av hovedtransportåren mellom Oslo og Trondheim og er et helt sentralt prosjekt for trafikksikkerhet, framkommelighet og regional utvikling i Trøndelag.',
    BOMPENGER_PROP,
    BOMPENGER_TOPIC,
  ),
  false,
);
assert.equal(
  accepts(
    'Ny E16 under Sollihøgda fjerner en flaskehals på strekningen og gir en mer effektiv og forutsigbar vei.',
    BOMPENGER_PROP,
    BOMPENGER_TOPIC,
  ),
  false,
);
assert.equal(
  accepts(
    'Bompenger er nødvendig for å realisere viktige samferdselsprosjekter, men at den samlede bompengebelastningen ikke må bli urimelig.',
    BOMPENGER_PROP,
    BOMPENGER_TOPIC,
  ),
  true,
);
assert.equal(
  accepts(
    'Det resulterer i at innbyggerne som betaler på bommen i Hofstad, opplever at de betaler for en uferdig vei. Dette er med på å rokke ved bompengesystemets legitimitet.',
    BOMPENGER_PROP,
    BOMPENGER_TOPIC,
  ),
  true,
);

// live4 fossilreklame — beholdes
assert.equal(
  accepts(
    'Formålet bryter altså grunnleggende med Norges klimaforpliktelser i Parisavtalen.',
    FOSSIL_PROP,
    FOSSIL_TOPIC,
  ),
  true,
);
assert.equal(
  accepts(
    'Et generelt forbud mot reklame for fossil energi, fossildrevne biler, fly- og cruisereiser vil være et inngripende tiltak med svært usikker klimaeffekt.',
    FOSSIL_PROP,
    FOSSIL_TOPIC,
  ),
  true,
);

// live4 Tesla — generell førerstøtte uten Tesla/FSD-godkjenning
assert.equal(
  accepts(
    'Avanserte førerstøttesystemer kan gi økt trafikksikkerhet og bedre flyt i trafikken når de brukes riktig.',
    TESLA_PROP,
    TESLA_TOPIC,
  ),
  false,
);
assert.equal(
  accepts(
    'EU godkjenner Teslas selvkjørings-system, og Norge avventer EUs beslutning før nasjonal anerkjennelse av FSD.',
    TESLA_PROP,
    TESLA_TOPIC,
  ),
  true,
);

console.log('argument-proposition-relevance.live4.test.ts: ok');