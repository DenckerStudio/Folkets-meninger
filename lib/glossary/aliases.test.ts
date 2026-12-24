import assert from 'node:assert/strict';
import { aliasesFromCommaSeparated, parseAliasesFromCommaSeparated } from '@/lib/glossary/aliases';

assert.deepEqual(parseAliasesFromCommaSeparated('a, b;c'), ['a', ' b', 'c']);
assert.deepEqual(aliasesFromCommaSeparated('kortvedtaket, Kortvedtaket,  '), ['kortvedtaket']);
assert.deepEqual(aliasesFromCommaSeparated(''), []);

console.log('lib/glossary/aliases.test.ts: ok');