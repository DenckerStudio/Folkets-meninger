import assert from 'node:assert/strict';
import { buildSakssokFactReceipt } from '@/lib/admin/research/sakssok/fact-receipt';
import type { SakssokDossier } from '@/lib/admin/research/sakssok/schema';

const dossier: SakssokDossier = {
  status_summary: 'Test.',
  regulation: null,
  generated_at: new Date().toISOString(),
  timeline: [],
  positions: [],
  arguments_for: [],
  arguments_against: [],
  gaps: [],
  missing_counterpart: null,
};

const receipt = buildSakssokFactReceipt({
  dossier,
  hits: [
    {
      id: 'media:1',
      title: 'ITavisen',
      url: 'https://itavisen.no/tesla',
      domain: 'itavisen.no',
      snippet: 'kort',
      publishedAt: null,
      sourceType: 'media',
      unreadable: false,
    },
  ],
  fetchDiagnostics: [
    {
      url: 'https://itavisen.no/tesla',
      chars: 49,
      unreadable: true,
      strategy: 'generic_fetch',
      note: 'HTTP 403',
    },
  ],
});

assert.equal(receipt.sources_used[0]?.unreadable, true);

console.log('fact-receipt.test.ts: ok');