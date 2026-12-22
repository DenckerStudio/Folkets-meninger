import assert from 'node:assert/strict';
import {
  parsePartyPromisesIngestBody,
  withPartyPromiseExtractedHash,
} from '@/lib/party-promises/ops-schema';
import { computePartyPromiseExtractedHash } from '@/lib/party-promises/extracted-hash';

const valid = {
  promises: [
    {
      party_code: 'H',
      party_name: 'Høyre',
      program_title: 'Program 2025–2029',
      source_url: 'https://example.com/h.pdf',
      promise_text: 'Vi vil kutte skatt.',
      topic_tags: ['skatt'],
    },
  ],
};

const parsed = parsePartyPromisesIngestBody(valid);
assert.equal(parsed.ok, true);
if (parsed.ok) {
  const row = withPartyPromiseExtractedHash(parsed.input.promises[0]);
  assert.equal(
    row.extracted_hash,
    computePartyPromiseExtractedHash({
      party_code: 'H',
      period: '2025-2029',
      source_url: 'https://example.com/h.pdf',
      promise_text: 'Vi vil kutte skatt.',
      chapter: null,
      page_number: null,
    }),
  );
}

const bad = parsePartyPromisesIngestBody({ promises: [] });
assert.equal(bad.ok, false);

console.log('lib/party-promises/ops-schema.test.ts ok');