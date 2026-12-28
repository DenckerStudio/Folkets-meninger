import assert from 'node:assert/strict';
import { verifyPostUpdateEventReference } from '@/lib/blog/post-update-event-verify';

const post = {
  slug: 'test',
  sourceEvent: 'research_topic:abc',
  relatedSakIds: ['103102'],
  relatedHoringIds: ['10005964'],
  postSourceUrls: ['https://www.regjeringen.no/no/dokument/prop-133/'],
};

const voteringRow = {
  votering_id: 88441,
  antall_for: 45,
  antall_mot: 32,
  votering_tema: 'Innstilling fra komiteen',
  votering_tid: `/Date(${Date.UTC(2026, 11, 20)})/`,
};

const alignedCorpus = `sak 103102 votering 88441 antall_for 45 antall_mot 32 Innstilling fra komiteen`;
const alignedBody =
  'Stortinget behandlet saken 2026-12-20. Innstillingen ble vedtatt med 45 mot 32 stemmer, jf. votering 88441 på sak 103102.';

const unrelatedBody =
  'Komitéen diskuterte en helt annen sak om jordbruk uten votering, uten tall fra denne behandlingen.';

void (async () => {
  const voteOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '103102',
      votering_id: '88441',
    },
    post,
    sourceCorpus: alignedCorpus,
    sourceUrls: ['https://www.stortinget.no/'],
    bodyMarkdown: alignedBody,
    deps: {
      fetchVoteringer: async () => ({
        ok: true,
        data: [voteringRow],
      }),
    },
  });
  assert.equal(voteOk.ok, true);
  if (voteOk.ok) {
    assert.equal(voteOk.evidence.eventDateOslo, '2026-12-20');
  }

  const voteMismatch = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '103102',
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
    },
  });
  assert.equal(voteMismatch.ok, false);
  if (!voteMismatch.ok) {
    assert.equal(voteMismatch.certainty, 'mismatch');
  }

  const upstream = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '103102',
      votering_id: '88441',
    },
    post,
    sourceCorpus: alignedCorpus,
    sourceUrls: [],
    bodyMarkdown: alignedBody,
    deps: {
      fetchVoteringer: async () => ({ ok: false, kind: 'upstream', error: 'timeout' }),
    },
  });
  assert.equal(upstream.ok, false);
  if (!upstream.ok) assert.equal(upstream.certainty, 'uncertain');

  const externalUncertain = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      subject_identifiers: [],
    },
    post,
    sourceCorpus: 'Nyhet uten tydelig kobling.',
    sourceUrls: ['https://www.regjeringen.no/no/aktuelt/nyhet/id123/'],
    bodyMarkdown: alignedBody,
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: 'En generell nyhet uten dokumentreferanser.',
        finalUrl: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      }),
      fetchSak: async () => ({
        id: 103102,
        henvisning: 'Prop. 133 L (2024–2025)',
      }),
    },
  });
  assert.equal(externalUncertain.ok, false);
  if (!externalUncertain.ok) assert.equal(externalUncertain.certainty, 'uncertain');

  const externalOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'external',
      primary_source_url: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      subject_identifiers: ['Prop. 133 L (2024–2025)'],
    },
    post,
    sourceCorpus:
      'Prop. 133 L (2024–2025) ble behandlet. Sak 103102 på stortinget.no/sak/103102. 2026-12-20',
    sourceUrls: ['https://www.regjeringen.no/no/aktuelt/nyhet/id123/'],
    bodyMarkdown:
      'Regjeringen oppsummerte Prop. 133 L (2024–2025) 2026-12-20 etter behandling i Stortinget.',
    deps: {
      fetchExternal: async () => ({
        ok: true,
        text: 'Artikkel om Prop. 133 L (2024–2025) og sak https://www.stortinget.no/sak/103102 2026-12-20',
        finalUrl: 'https://www.regjeringen.no/no/aktuelt/nyhet/id123/',
      }),
      fetchSak: async () => ({
        id: 103102,
        henvisning: 'Prop. 133 L (2024–2025)',
      }),
    },
  });
  assert.equal(externalOk.ok, true);

  const horingOk = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'horing',
      horing_id: '10005964',
    },
    post,
    sourceCorpus:
      'Høring 10005964 om Prop. 133 L startet 2026-11-01 med innspillsfrist 2026-12-15. Sak 103102.',
    sourceUrls: [],
    bodyMarkdown:
      'Stortinget åpnet høring 10005964 om saken 103102. Innspillsfristen er 2026-12-15.',
    deps: {
      fetchHoring: async () => ({
        ok: true,
        hearing: {
          id: '10005964',
          horing_status: 'Aktiv',
          start_dato: '/Date(1761955200000)/',
          innspillsfrist: '/Date(1765756800000)/',
          horing_sak_info_liste: [{ sak_id: 103102, sak_henvisning: 'Prop. 133 L (2024–2025)' }],
        },
      }),
    },
  });
  assert.equal(horingOk.ok, true);

  const sakOk = await verifyPostUpdateEventReference({
    reference: { provider: 'stortinget', kind: 'sak', sak_id: '103102' },
    post,
    sourceCorpus: 'Sak 103102 Prop. 133 L (2024–2025) fikk oppdatert vedtak 2026-12-18.',
    sourceUrls: [],
    bodyMarkdown: 'Sak 103102 ble oppdatert 2026-12-18 med ny innstilling fra komitéen.',
    deps: {
      fetchSak: async () => ({
        id: 103102,
        henvisning: 'Prop. 133 L (2024–2025)',
        sist_oppdatert_dato: '/Date(1766016000000)/',
        korttittel: 'Prop. 133 L',
      }),
    },
  });
  assert.equal(sakOk.ok, true);

  console.log('post-update-event-verify.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});