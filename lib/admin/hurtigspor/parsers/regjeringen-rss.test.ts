import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  classifyRegjeringenPressText,
  REGJERINGEN_JD_PRESS_RSS_URL,
} from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';

assert.match(REGJERINGEN_JD_PRESS_RSS_URL, /rss\/rss\/2581966/);

const body = readFileSync(
  join(import.meta.dirname, '../fixtures/bevapning-regjeringen-2026-12-30.txt'),
  'utf8',
);
assert.equal(classifyRegjeringenPressText('Lovfester generell bevæpning av politiet', body), 'lov_ikrafttredelse');

console.log('lib/admin/hurtigspor/parsers/regjeringen-rss.test.ts: ok');