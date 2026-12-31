import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL,
  mapFylkeTotalsForInnsikt,
  publicInsightCellValue,
} from '@/lib/innsikt/privacy';

assert.equal(publicInsightCellValue(4), null);
assert.equal(publicInsightCellValue(5), 5);
assert.equal(publicInsightCellValue(null), null);

const redacted = mapFylkeTotalsForInnsikt([
  {
    code: '03',
    name: 'Oslo',
    ja: null,
    nei: null,
    blank: null,
    total: 3,
    sufficientData: false,
  },
  {
    code: '11',
    name: 'Rogaland',
    ja: 6,
    nei: 4,
    blank: 1,
    total: 11,
    sufficientData: true,
  },
]);

assert.equal(redacted[0]?.belowThresholdLabel, INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL);
assert.equal(redacted[0]?.ja, null);

const pageSrc = readFileSync(
  join(process.cwd(), 'components/innsikt/innsikt-poll-fylke.tsx'),
  'utf8',
);
assert.match(pageSrc, /INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL|For få stemmer/);
assert.doesNotMatch(pageSrc, /\$\{row\.total\}/);

console.log('lib/innsikt/privacy.test.ts: ok');
const [pending, small, published] = mapFylkeTotalsForInnsikt([
  { code: '03', name: 'Oslo', total: 5, ja: null, nei: null, blank: null, sufficientData: false },
  { code: '03', name: 'Oslo', total: 4, ja: 4, nei: 0, blank: 0, sufficientData: true },
  { code: '03', name: 'Oslo', total: 5, ja: 5, nei: 0, blank: 0, sufficientData: true },
]);
assert.equal(pending.belowThresholdLabel, 'Fordelingen er ikke publisert ennå.');
assert.equal(small.belowThresholdLabel, INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL);
assert.equal(small.ja, null);
assert.equal(published.ja, 5);
