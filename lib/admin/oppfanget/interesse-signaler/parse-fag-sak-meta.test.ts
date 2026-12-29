import assert from 'node:assert/strict';
import { parseFagSakAiGroupMeta } from '@/lib/admin/oppfanget/interesse-signaler/parse-fag-sak-meta';

const meta = parseFagSakAiGroupMeta('TU, Digi | 2025-11-01–2025-12-01 | Teknologi/digitalisering');
assert.deepEqual(meta.outlets, ['TU', 'Digi']);
assert.equal(meta.dateFrom, '2025-11-01');
assert.equal(meta.dateTo, '2025-12-01');
assert.equal(meta.topicCategory, 'Teknologi/digitalisering');

console.log('lib/admin/oppfanget/interesse-signaler/parse-fag-sak-meta.test.ts: ok');