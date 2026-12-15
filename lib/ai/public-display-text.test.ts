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

console.log('lib/ai/public-display-text.test.ts: ok');