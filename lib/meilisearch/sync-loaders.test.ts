import assert from 'node:assert/strict';
import {
  MEILI_SUPABASE_PAGE_SIZE,
} from '@/lib/meilisearch/supabase-paginated-fetch';
import { loadPartyPromiseMeiliDocumentsFromSupabase } from '@/lib/meilisearch/sync-supabase-table-load';
import type { PartyPromiseMeiliRow } from '@/lib/meilisearch/map-party-promise';

function makePartyPromiseRow(index: number): PartyPromiseMeiliRow {
  return {
    id: String(index),
    party_code: 'A',
    party_name: 'Arbeiderpartiet',
    period: '2021-2025',
    program_title: 'Arbeiderpartiets program',
    source_url: 'https://example.com/program.pdf',
    chapter: null,
    topic_tags: ['helse'],
    promise_text: `Løfte nummer ${index}`,
    summary: null,
    created_at: '2024-06-01T12:00:00.000Z',
  };
}

function partyPromisesSupabaseMock(totalRows: number) {
  const rangeCalls: Array<{ from: number; to: number }> = [];

  return {
    rangeCalls,
    service: {
      from(table: string) {
        assert.equal(table, 'party_promises');
        return {
          select(_columns: string) {
            return {
              order(column: string, options: { ascending: boolean }) {
                assert.equal(column, 'id');
                assert.equal(options.ascending, true);
                return {
                  async range(from: number, to: number) {
                    rangeCalls.push({ from, to });
                    assert.equal(to - from + 1, MEILI_SUPABASE_PAGE_SIZE);
                    const start = from;
                    const count = Math.min(MEILI_SUPABASE_PAGE_SIZE, totalRows - start);
                    const data =
                      count > 0
                        ? Array.from({ length: count }, (_, i) => makePartyPromiseRow(start + i + 1))
                        : [];
                    return { data, error: null };
                  },
                };
              },
            };
          },
        };
      },
    },
  };
}

async function run() {
  // Samme paginering som `loadPartyPromiseMeiliDocuments` (delegert til FromSupabase).
  const totalRows = 1250;
  const mock = partyPromisesSupabaseMock(totalRows);
  const docs = await loadPartyPromiseMeiliDocumentsFromSupabase(
    mock.service as unknown as Parameters<typeof loadPartyPromiseMeiliDocumentsFromSupabase>[0],
  );

  assert.equal(docs.length, totalRows);
  assert.equal(mock.rangeCalls.length, 2);
  assert.deepEqual(mock.rangeCalls[0], { from: 0, to: MEILI_SUPABASE_PAGE_SIZE - 1 });
  assert.deepEqual(mock.rangeCalls[1], {
    from: MEILI_SUPABASE_PAGE_SIZE,
    to: MEILI_SUPABASE_PAGE_SIZE * 2 - 1,
  });
  assert.equal(docs[0]?.kind, 'party_promise');
  assert.match(docs[docs.length - 1]?.id ?? '', /1250$/);

  console.log('lib/meilisearch/sync-loaders.test.ts ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});