import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDocumentRefSakIndexFromStortingetSaker } from '@/lib/blog/post-update-document-ref-uniqueness';
import { verifyPostUpdateEventReference } from '@/lib/blog/post-update-event-verify';

const stortingetRows = JSON.parse(
  readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/stortinget-saker-2026-ls-index.json'),
    'utf8',
  ),
) as Array<{ id: number; henvisning: string }>;
const verificationRefIndex = buildDocumentRefSakIndexFromStortingetSaker(stortingetRows);

const regjeringenFixture = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-10-l-snippet.html'),
  'utf8',
);

const post = {
  slug: 'test',
  sourceEvent: 'research_topic:abc',
  relatedSakIds: ['200132'],
  relatedHoringIds: ['10005964'],
  postSourceUrls: [],
};

const voteringRow = {
  votering_id: 88441,
  antall_for: 45,
  antall_mot: 32,
  votering_tema: 'Innstilling fra komiteen',
  votering_tid: `/Date(${Date.UTC(2026, 11, 20)})/`,
};

const alignedCorpus = `sak 200132 votering 88441 antall_for 45 antall_mot 32 Prop. 10 L (2026-2027)`;
const alignedBodyPublic =
  'Stortinget behandlet Prop. 10 L (2026–2027) 2026-12-20. Innstillingen ble vedtatt med 45 mot 32 stemmer.';

const unrelatedBody =
  'Komitéen diskuterte en helt annen sak om jordbruk uten votering, uten tall fra denne behandlingen.';

function externalHtml(mainText: string, publishedIso = '2026-12-20T10:00:00.000Z'): string {
  return `<!doctype html><html><head><meta property="article:published_time" content="${publishedIso}"/></head><body><main>${mainText}</main></body></html>`;
}

void (async () => {
  const voteOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200132',
      votering_id: '88441',
    },
    post,
    sourceCorpus: alignedCorpus,
    sourceUrls: ['https://www.stortinget.no/'],
    bodyMarkdown: alignedBodyPublic,
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [voteringRow],
      }),
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026–2027)',
        korttittel: 'Endringer i skatteloven',
      }),
    },
  });
  assert.equal(voteOk.ok, true);

  const unanimous = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200132',
      votering_id: '88441',
    },
    post,
    sourceCorpus: `sak 200132 votering 88441 antall_for 85 antall_mot -1 Prop. 10 L (2026-2027)`,
    sourceUrls: [],
    bodyMarkdown:
      'Stortinget vedtok Prop. 10 L (2026–2027) enstemmig med 85 stemmer 2026-12-20.',
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [{ ...voteringRow, antall_for: 85, antall_mot: -1 }],
      }),
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026–2027)',
      }),
    },
  });
  assert.equal(unanimous.ok, true);

  const voteMismatch = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200132',
      votering_id: '88441',
    },
    post,
    sourceCorpus: alignedCorpus,
    sourceUrls: [],
    bodyMarkdown: unrelatedBody,
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [voteringRow],
      }),
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026–2027)',
      }),
    },
  });
  assert.equal(voteMismatch.ok, false);

  const budgetKortvedtak =
    'Rammeområde 16 ble vedtatt med netto sum 102 630 957 000 kroner.';
  const budgetPost = { ...post, relatedSakIds: ['200443'] };
  const budgetVoteOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200443',
      votering_id: '90001',
    },
    post: budgetPost,
    sourceCorpus: 'sak 200443 votering 90001 Prop. 1 S (2026-2027)',
    sourceUrls: [],
    bodyMarkdown:
      'Prop. 1 S (2026–2027): Rammeområde 16 ble vedtatt med netto sum 102 630 957 000 kroner. 2026-12-20 med 85 stemmer enstemmig.',
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [
          {
            votering_id: 90001,
            antall_for: 85,
            antall_mot: -1,
            votering_tema: 'Statsbudsjettet',
            votering_tid: `/Date(${Date.UTC(2026, 11, 20)})/`,
          },
        ],
      }),
      fetchSak: async () => ({
        id: 200443,
        henvisning: 'Prop. 1 S (2026–2027)',
        kortvedtak: budgetKortvedtak,
      }),
    },
  });
  assert.equal(budgetVoteOk.ok, true);

  const budgetCorpusOnly = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200443',
      votering_id: '90001',
    },
    post: budgetPost,
    sourceCorpus: `sak 200443 votering 90001 ${budgetKortvedtak}`,
    sourceUrls: [],
    bodyMarkdown:
      'Prop. 1 S (2026–2027): Rammeområde 16 ble vedtatt med netto sum 102 630 957 000 kroner. 2026-12-20 med 85 stemmer enstemmig.',
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [
          {
            votering_id: 90001,
            antall_for: 85,
            antall_mot: -1,
            votering_tema: 'Statsbudsjettet',
            votering_tid: `/Date(${Date.UTC(2026, 11, 20)})/`,
          },
        ],
      }),
      fetchSak: async () => ({
        id: 200443,
        henvisning: 'Prop. 1 S (2026–2027)',
      }),
    },
  });
  assert.equal(budgetCorpusOnly.ok, false);

  const regjeringenOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/dokument/prop-10/',
      subject_identifiers: [],
    },
    post,
    sourceCorpus: 'Prop. 10 L (2026-2027) ble lagt fram 2026-11-15.',
    sourceUrls: ['https://www.regjeringen.no/no/dokument/prop-10/'],
    bodyMarkdown:
      'Regjeringen la fram Prop. 10 L (2026–2027) 15. november 2026, i tråd med statsbudsjettet.',
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: regjeringenFixture,
        finalUrl: 'https://www.regjeringen.no/no/dokument/prop-10/',
      }),
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026&#x2013;2027)',
      }),
      fetchHoringById: async () => ({ ok: false, kind: 'not_found' }),
      documentRefSakIndex: verificationRefIndex,
    },
  });
  assert.equal(regjeringenOk.ok, true);

  const poisoned = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      subject_identifiers: ['Prop. 99 L (2026-2027)'],
    },
    post,
    sourceCorpus: 'Prop. 99 L (2026-2027) Prop. 10 L også nevnt.',
    sourceUrls: ['https://www.regjeringen.no/no/aktuelt/nyhet/id123/'],
    bodyMarkdown: 'Nyhet om Prop. 99 L (2026–2027).',
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: externalHtml('<h1>Prop. 99 L (2026-2027)</h1><p>Kun denne saken.</p>'),
        finalUrl: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      }),
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026-2027)',
      }),
      fetchHoringById: async () => ({ ok: false, kind: 'not_found' }),
      documentRefSakIndex: verificationRefIndex,
    },
  });
  assert.equal(poisoned.ok, false);

  const bfdHtml = readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/regjeringen-bfd-prop-1-s.html'),
    'utf8',
  );
  const resolvePrp = async (href: string) => {
    if (href.includes('/PRP/1/20262027/BFD')) return '200111';
    return null;
  };
  const bfdJusticePost = {
    ...post,
    relatedSakIds: ['200222'],
  };
  const bfdBlocked = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/aktuelt/bfd-budsjett/',
      subject_identifiers: [],
    },
    post: bfdJusticePost,
    sourceCorpus: 'Prop. 1 S (2026-2027) statsbudsjett.',
    sourceUrls: ['https://www.regjeringen.no/no/aktuelt/bfd-budsjett/'],
    bodyMarkdown: 'Prop. 1 S (2026–2027) for justisdepartementets budsjett.',
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: bfdHtml,
        finalUrl: 'https://www.regjeringen.no/no/aktuelt/bfd-budsjett/',
      }),
      fetchSak: async () => ({
        id: 200222,
        henvisning: 'Prop. 1 S (2026–2027)',
        korttittel: 'Justisdepartementets budsjett',
      }),
      fetchHoringById: async () => ({ ok: false, kind: 'not_found' }),
      resolvePrpHref: resolvePrp,
      documentRefSakIndex: verificationRefIndex,
    },
  });
  assert.equal(bfdBlocked.ok, false);
  if (!bfdBlocked.ok) assert.equal(bfdBlocked.certainty, 'uncertain');

  const lsHtml = readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-1-ls.html'),
    'utf8',
  );
  const lsWrongPost = { ...post, relatedSakIds: ['200451'] };
  const lsBlocked = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/aktuelt/prop-1-ls/',
      subject_identifiers: [],
    },
    post: lsWrongPost,
    sourceCorpus: 'Prop. 1 LS (2026-2027).',
    sourceUrls: ['https://www.regjeringen.no/no/aktuelt/prop-1-ls/'],
    bodyMarkdown: 'Prop. 1 LS (2026–2027) er lagt fram.',
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: lsHtml,
        finalUrl: 'https://www.regjeringen.no/no/aktuelt/prop-1-ls/',
      }),
      fetchSak: async () => ({
        id: 200451,
        henvisning: 'Prop. 1 LS (2026–2027)',
      }),
      fetchHoringById: async () => ({ ok: false, kind: 'not_found' }),
      resolvePrpHref: async () => null,
      documentRefSakIndex: verificationRefIndex,
    },
  });
  assert.equal(lsBlocked.ok, false);
  if (!poisoned.ok) assert.equal(poisoned.certainty, 'mismatch');

  const sakOk = await verifyPostUpdateEventReference({
    reference: { provider: 'stortinget', kind: 'sak', sak_id: '200132' },
    post,
    sourceCorpus: 'Prop. 10 L (2026-2027) behandlet i komité 2026-12-18 sak 200132',
    sourceUrls: [],
    bodyMarkdown: 'Prop. 10 L (2026–2027) fikk oppdatert innstilling 2026-12-18.',
    deps: {
      fetchSak: async () => ({
        id: 200132,
        henvisning: 'Prop. 10 L (2026-2027)',
        korttittel: 'Endringer i skatteloven',
        saksgang: {
          saksgang_steg_liste: [
            {
              navn: 'Komité',
              saksgang_hendelse_liste: [{ id: 'INNST', dato: '18.12.2026 00:00:00' }],
            },
          ],
        },
      }),
    },
  });
  assert.equal(sakOk.ok, true);
  if (sakOk.ok) {
    assert.equal(sakOk.evidence.eventDateOslo, '2026-12-18');
  }

  console.log('post-update-event-verify.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});