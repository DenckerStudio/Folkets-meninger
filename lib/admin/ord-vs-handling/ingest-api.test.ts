import assert from 'node:assert/strict';
import {
  handleOrdVsHandlingIngestPost,
  type OrdVsHandlingApiDeps,
} from '@/lib/admin/ord-vs-handling/api';
import type { OrdVsHandlingDraftRow, OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';

const form: OrdVsHandlingFormPayload = {
  workingTitle: 'Skatteløfte mot votering',
  subject: {
    kind: 'partilinje',
    actorName: 'Arbeiderpartiet',
    partyCode: 'A',
  },
  statement: {
    date: '2024-03-12',
    summary:
      'Partiet sa i partiprogrammet at formuesskatten skal beholdes uendret frem mot neste stortingsperiode.',
    primarySourceUrl: 'https://example.com/program',
  },
  stortingetVote: {
    issueId: '103102',
    date: '2025-06-01',
    position: 'mot',
    primarySourceUrl: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=103102',
  },
  alternativeProposal: {
    checked: true,
    reference: 'Dokument 12:3 (2024–2025) alternativt forslag',
    rationale: null,
  },
  counterpart: {
    mode: 'missing_documents',
    oppositionView: null,
    governmentView: null,
    missingNote: 'Motpartens syn foreligger ikke i dokumentene ennå.',
  },
};

const draftRow: OrdVsHandlingDraftRow = {
  id: 'draft-1',
  workflowStatus: 'til_vurdering',
  workingTitle: form.workingTitle,
  formPayload: form,
  internalFactReceipt: {},
  cmsPostId: null,
  cmsSlug: null,
  ingestFingerprint: 'abc',
  rejectionReason: null,
  source: 'n8n',
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
};

const originalCron = process.env.CRON_SECRET;
process.env.CRON_SECRET = 'ingest-test-secret';

function buildDeps(overrides?: Partial<OrdVsHandlingApiDeps>): OrdVsHandlingApiDeps {
  return {
    requireAdmin: async () => ({
      ok: false as const,
      status: 401 as const,
      error: 'n/a',
    }),
    serviceRoleConfigured: () => true,
    isCmsConfigured: () => true,
    list: async () => ({ drafts: [], tableMissing: false }),
    get: async () => ({ draft: null, tableMissing: false }),
    create: async () => ({ ok: false as const, reason: 'invalid_form' as const }),
    update: async () => ({ ok: false as const, reason: 'invalid_form' as const }),
    attachCms: async () => ({ ok: false, draft: null, tableMissing: false }),
    exportCms: async () => ({ ok: false, status: 503, error: 'n/a' }),
    ingest: async () => ({
      ok: true as const,
      draft: draftRow,
      validation: { ok: true, issues: [], textFlags: { relativeTime: [], motiveWords: [] } },
      factReceipt: {
        schema: 'fm-admin-ord-vs-handling-fact-receipt-v1',
        hindsight: true,
        generator: 'fm-admin-ord-vs-handling',
        generatedAt: '2025-01-01T00:00:00Z',
        summary: 's',
        sources: [],
        verified_dates: [],
        verified_numbers: [],
        party_checks: [],
        attribution_checks: [],
        alternative_proposal_check: { ok: true, reference: 'r', note: null },
        motpart: { status: 'missing' },
        document_ids: { sak_id: '103102' },
        warnings: [],
      },
      created: true,
    }),
    reject: async () => ({ ok: false, draft: null, tableMissing: false }),
    markApproved: async () => ({ ok: false, draft: null, tableMissing: false }),
    ...overrides,
  };
}

async function run() {
  const unauthorized = await handleOrdVsHandlingIngestPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ form }),
    }),
    buildDeps(),
  );
  assert.equal(unauthorized.status, 401);

  const ok = await handleOrdVsHandlingIngestPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cron-secret': 'ingest-test-secret',
      },
      body: JSON.stringify({ form }),
    }),
    buildDeps(),
  );
  assert.equal(ok.status, 201);
  assert.equal((ok.body as { created?: boolean }).created, true);

  let ingestCalls = 0;
  const idempotent = await handleOrdVsHandlingIngestPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cron-secret': 'ingest-test-secret',
      },
      body: JSON.stringify({ form }),
    }),
    buildDeps({
      ingest: async () => {
        ingestCalls += 1;
        return {
          ok: true as const,
          draft: draftRow,
          validation: { ok: true, issues: [], textFlags: { relativeTime: [], motiveWords: [] } },
          factReceipt: {
            schema: 'fm-admin-ord-vs-handling-fact-receipt-v1',
            hindsight: true,
            generator: 'fm-admin-ord-vs-handling',
            generatedAt: '2025-01-01T00:00:00Z',
            summary: 's',
            sources: [],
            verified_dates: [],
            verified_numbers: [],
            party_checks: [],
            attribution_checks: [],
            alternative_proposal_check: { ok: true, reference: 'r', note: null },
            motpart: { status: 'missing' },
            document_ids: { sak_id: '103102' },
            warnings: [],
          },
          created: false,
        };
      },
    }),
  );
  assert.equal(idempotent.status, 200);
  assert.equal((idempotent.body as { created?: boolean }).created, false);
  assert.equal(ingestCalls, 1);

  if (originalCron === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCron;
}

void run().then(() => {
  console.log('lib/admin/ord-vs-handling/ingest-api.test.ts ok');
});