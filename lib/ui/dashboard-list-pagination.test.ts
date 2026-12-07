import assert from 'node:assert/strict';
import {
  countRemainingVisibleItems,
  DASHBOARD_LIST_PAGE_SIZE,
  hasMoreListItems,
  nextVisibleListCount,
  sliceVisibleList,
} from './dashboard-list-pagination';

const items = Array.from({ length: 50 }, (_, i) => i);

assert.equal(sliceVisibleList(items, 24).length, 24);
assert.equal(sliceVisibleList(items, 0).length, 0);
assert.deepEqual(sliceVisibleList(items, 100), items);

assert.equal(countRemainingVisibleItems(158, 24), 134);
assert.equal(countRemainingVisibleItems(10, 24), 0);

assert.equal(hasMoreListItems(158, 24), true);
assert.equal(hasMoreListItems(20, 24), false);

assert.equal(
  nextVisibleListCount(24, 158, DASHBOARD_LIST_PAGE_SIZE),
  48,
);
assert.equal(nextVisibleListCount(150, 158, DASHBOARD_LIST_PAGE_SIZE), 158);
assert.equal(nextVisibleListCount(158, 158, DASHBOARD_LIST_PAGE_SIZE), 158);