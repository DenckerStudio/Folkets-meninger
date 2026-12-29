import assert from 'node:assert/strict';
import { fuzzyLawTitleMatchScore } from '@/lib/admin/research/sakssok/law-title-match';

assert.ok(
  fuzzyLawTitleMatchScore(
    'lov om folketrygdende ydelser',
    'Lov om folketrygd (folketrygdloven)',
  ) >= 0.45,
);

assert.ok(
  fuzzyLawTitleMatchScore('vegtrafikkloven', 'Lov om vegtrafikk (vegtrafikkloven)') >= 0.45,
);

console.log('law-title-match.test.ts: ok');