import assert from 'node:assert/strict';
import {
  BLOG_AI_ASSISTED_AUTHOR_NOTE,
  stripModelNamesFromPublicDisplayText,
} from './public-display-text';

assert.equal(
  stripModelNamesFromPublicDisplayText(
    'Utkast laget med AI-støtte (gemma4), gjennomgått og godkjent av redaksjonen.',
  ),
  'Utkast laget med AI-støtte, gjennomgått og godkjent av redaksjonen.',
);

assert.equal(
  stripModelNamesFromPublicDisplayText('Tekst (gemma4:27b-it-qat) her.'),
  'Tekst her.',
);

assert.equal(stripModelNamesFromPublicDisplayText('Uendret vanlig setning.'), 'Uendret vanlig setning.');

assert.equal(
  stripModelNamesFromPublicDisplayText('Ingress med gemma4 og (qwen3.5) i parentes.'),
  'Ingress med i parentes.',
);

assert.equal(
  stripModelNamesFromPublicDisplayText('Skjult for admin', { isAdmin: true }),
  'Skjult for admin',
);

assert.equal(
  BLOG_AI_ASSISTED_AUTHOR_NOTE,
  'Utkast laget med AI-støtte, gjennomgått og godkjent av redaksjonen.',
);

const markdownBody = `Intro avsnitt.

## Hva foreslås

Tekst under overskrift.

- Første punkt
- Andre punkt

1. Første nummer
2. Andre nummer

\`\`\`ts
const x = 1;
\`\`\`

Etter kode.`;

assert.equal(
  stripModelNamesFromPublicDisplayText(markdownBody),
  markdownBody,
  'markdown uten modellnavn skal beholde alle linjeskift',
);

const markdownWithModel = `## Overskrift

Avsnitt med gemma4:27b inline.

- Punkt én
- Punkt to`;

assert.equal(
  stripModelNamesFromPublicDisplayText(markdownWithModel),
  `## Overskrift

Avsnitt med inline.

- Punkt én
- Punkt to`,
  'modellnavn fjernes per linje uten å kollapse linjeskift',
);

console.log('lib/ai/public-display-text.test.ts: ok');