import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cardSource = readFileSync(join(process.cwd(), 'components/opinions/opinion-card.tsx'), 'utf-8');
const ctaSource = readFileSync(
  join(process.cwd(), 'components/opinions/system-opinion-write-cta.tsx'),
  'utf-8',
);
const labelSource = readFileSync(
  join(process.cwd(), 'components/opinions/opinion-author-label.tsx'),
  'utf-8',
);

assert.match(labelSource, /Systemgenerert/);
assert.match(labelSource, /DEBATE_SUMMARY_SOURCE_LABEL/);
assert.match(labelSource, /DEBATE_SUMMARY_SOURCE_LABEL/);
assert.doesNotMatch(labelSource, /\bAI\b/);
assert.doesNotMatch(labelSource, /Reddit/i);

assert.match(cardSource, /SystemOpinionWriteCta/);
assert.match(cardSource, /opinion\.systemGenerated\s*\?/);

assert.match(ctaSource, /Enig\? Uenig\? Skriv din egen mening/);
assert.match(ctaSource, /min-h-11/);
assert.match(ctaSource, /folketsMeningerForSak/);
assert.match(ctaSource, /compose:\s*true/);
assert.match(ctaSource, /compose=1/);

const userCardSection = cardSource.split('SystemOpinionWriteCta')[0] ?? '';
assert.doesNotMatch(userCardSection, /Enig\? Uenig\? Skriv din egen mening/);

console.log('lib/opinions/opinion-card-ui.test.ts ok');