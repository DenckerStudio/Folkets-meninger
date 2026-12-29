import assert from 'node:assert/strict';
import { LOVDATA_INDEX_SCHEMA_VERSION } from '@/lib/lovdata/index-schema-version';

assert.ok(LOVDATA_INDEX_SCHEMA_VERSION.length >= 8);
assert.match(LOVDATA_INDEX_SCHEMA_VERSION, /^[a-z0-9-]+$/i);

console.log('lib/lovdata/index-schema-version.test.ts: ok');