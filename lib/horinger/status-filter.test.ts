import assert from 'node:assert/strict';
import {
  HORING_STATUS_FILTER_ALL,
  HORING_STATUS_FILTER_OPEN,
  horingStatusFilterHadExplicitParam,
  horingStatusFilterToParam,
  parseHoringStatusFilterParam,
  resolveDefaultHoringStatusFilter,
} from './status-filter';

assert.equal(resolveDefaultHoringStatusFilter(5), HORING_STATUS_FILTER_OPEN);
assert.equal(resolveDefaultHoringStatusFilter(1), HORING_STATUS_FILTER_OPEN);
assert.equal(resolveDefaultHoringStatusFilter(0), HORING_STATUS_FILTER_ALL);

assert.equal(parseHoringStatusFilterParam(null, 3), HORING_STATUS_FILTER_OPEN);
assert.equal(parseHoringStatusFilterParam(null, 0), HORING_STATUS_FILTER_ALL);
assert.equal(parseHoringStatusFilterParam('apen', 0), HORING_STATUS_FILTER_OPEN);
assert.equal(parseHoringStatusFilterParam('alle', 10), HORING_STATUS_FILTER_ALL);
assert.equal(parseHoringStatusFilterParam('planlagt', 0), 'Planlagt');
assert.equal(parseHoringStatusFilterParam('bogus', 2), HORING_STATUS_FILTER_OPEN);

assert.equal(horingStatusFilterToParam(HORING_STATUS_FILTER_OPEN), 'apen');
assert.equal(horingStatusFilterToParam(HORING_STATUS_FILTER_ALL), 'alle');

assert.equal(horingStatusFilterHadExplicitParam(null), false);
assert.equal(horingStatusFilterHadExplicitParam('apen'), true);
assert.equal(horingStatusFilterHadExplicitParam('Åpen for innspill'), true);