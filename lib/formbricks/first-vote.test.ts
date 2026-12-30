import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  markFirstSiteVoteDone,
  readFirstSiteVoteDone,
  readFirstVoteSurveySampleIncluded,
} from '@/lib/formbricks/first-vote';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('first site vote flag is set once', () => {
  const storage = memoryStorage();
  assert.equal(readFirstSiteVoteDone(storage), false);
  markFirstSiteVoteDone(storage);
  assert.equal(readFirstSiteVoteDone(storage), true);
});

test('sample bucket is stable once assigned', () => {
  const storage = memoryStorage();
  const first = readFirstVoteSurveySampleIncluded(storage);
  const second = readFirstVoteSurveySampleIncluded(storage);
  assert.equal(first, second);
});