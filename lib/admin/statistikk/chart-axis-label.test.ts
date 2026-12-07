import assert from 'node:assert/strict';
import {
  chartXAxisTickInterval,
  compactChartAxisLabel,
} from '@/lib/admin/statistikk/chart-axis-label';

assert.equal(compactChartAxisLabel('7. des.'), '7. des');
assert.equal(compactChartAxisLabel('28. nov.'), '28. nov');
assert.equal(compactChartAxisLabel('3. januar 2026 med mer tekst'), '3. jan');
assert.equal(compactChartAxisLabel('veldig-lang-etikett'), 'veldig-l…');

assert.equal(chartXAxisTickInterval(7, true), 'preserveStartEnd');
assert.equal(chartXAxisTickInterval(30, false), 'preserveStartEnd');
assert.equal(chartXAxisTickInterval(30, true), 7);

console.log('lib/admin/statistikk/chart-axis-label.test.ts ok');