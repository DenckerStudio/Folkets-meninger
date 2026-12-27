import assert from 'node:assert/strict';

import { parseBrukereOpenUserId } from './parse-brukere-open-query';

const uuid = '550e8400-e29b-41d4-a716-446655440000';

assert.equal(parseBrukereOpenUserId(uuid), uuid);
assert.equal(parseBrukereOpenUserId(`  ${uuid}  `), uuid);
assert.equal(parseBrukereOpenUserId('not-a-uuid'), null);
assert.equal(parseBrukereOpenUserId(undefined), null);
assert.equal(parseBrukereOpenUserId(''), null);

console.log('parse-brukere-open-query.test.ts: ok');