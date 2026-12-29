import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SakVotering } from '@/lib/alignment/types';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { verifyPostUpdateEventReference } from '@/lib/blog/post-update-event-verify';

const fixtureDir = join(process.cwd(), 'lib/blog/fixtures/post-updates');

function loadVoteringer(sakId: string): SakVotering[] {
  const raw = JSON.parse(
    readFileSync(join(fixtureDir, `voteringer-${sakId}.json`), 'utf8'),
  ) as { sak_votering_liste: SakVotering[] };
  return raw.sak_votering_liste;
}

function loadSak(sakId: string): StortingetSakDetail {
  return JSON.parse(readFileSync(join(fixtureDir, `sak-${sakId}.json`), 'utf8')) as StortingetSakDetail;
}

const postBase = {
  slug: 'test',
  sourceEvent: 'research_topic:abc',
  postSourceUrls: [] as string[],
};

const cases: Array<{
  sakId: string;
  voteringId: string;
  bodyMarkdown: string;
  relatedSakIds: string[];
}> = [
  {
    sakId: '200356',
    voteringId: '28744',
    relatedSakIds: ['200356'],
    bodyMarkdown:
      'Stortinget behandlet saken 1. desember 2026 (Dokument 8:305 S (2025-2026), Innst. 67 S (2026-2027)). Stortinget har behandlet et representantforslag fra Høyre om modernisering av regelverket for offentlige søkerlister. Forslaget ble ikke vedtatt. Innstillingens tilråding ble vedtatt med 80 stemmer for og 19 mot. Forslag nr. 1 fra Høyre og Senterpartiet fikk 22 stemmer for og 77 mot og ble ikke vedtatt. Forslag nr. 2 fra Høyre og Senterpartiet fikk 23 stemmer for og 77 mot og ble ikke vedtatt.',
  },
  {
    sakId: '200367',
    voteringId: '28857',
    relatedSakIds: ['200367'],
    bodyMarkdown:
      'Stortinget behandlet saken 8. desember 2026 (Dokument 8:316 S (2025-2026), Innst. 94 S (2026-2027)). Stortinget har behandlet innstilling fra familie- og kulturkomiteen om å tillate digitale lotterier for frivillige organisasjoner og idrettslag, jf. Dokument 8:316 (2025-2026) og Innst. 94 S (2026-2027). Forslagene ble fremmet av representanter fra Fremskrittspartiet, men ingen av forslagene fikk flertall og ble dermed ikke vedtatt. I den alternative voteringen mellom innstillingen og forslag nr. 1–4 fra Fremskrittspartiet og Høyre ble innstillingen vedtatt med 56 stemmer for og 45 mot.',
  },
  {
    sakId: '200284',
    voteringId: '28732',
    relatedSakIds: ['200284'],
    bodyMarkdown:
      'Stortinget behandlet saken 1. desember 2026 (Dokument 8:278 S (2025-2026), Innst. 75 S (2026-2027)). Stortinget har behandlet et representantforslag fra Fremskrittspartiet om hastetiltak for å sette politiet bedre i stand til å trygge samfunnet i en usikker tid. Stortinget vedtok å be regjeringen utrede mulige incentivordninger for å beholde politiutdannede og politijurister i etaten. Forslag nr. 3 fra Høyre og Senterpartiet ble vedtatt med 57 stemmer for og 41 mot. Forslag nr. 4 fra Miljøpartiet De Grønne fikk 11 stemmer for og 88 mot og ble ikke vedtatt. Forslag nr. 1 og 2 fra Fremskrittspartiet fikk 29 stemmer for og 71 mot og ble ikke vedtatt.',
  },
  {
    sakId: '200447',
    voteringId: '28991',
    relatedSakIds: ['200447'],
    bodyMarkdown:
      'Stortinget behandlet saken 15. desember 2026 (Prop. 1 S (2026-2027), Innst. 16 S (2026-2027)). Stortinget har behandlet statsbudsjettet 2027 - Rammeområde 1 Statsforvaltning mv. Rammeområde 6 Innvandring, regional utvikling og bolig. Rammeområde 18 Rammeoverføringer til kommunesektoren mv. Rammeområde 1 ble vedtatt med netto utgiftsramme på 21 192 972 000 kroner, rammeområde 6 med 22 670 751 000 kroner og rammeområde 18 med 297 204 207 000 kroner. Innstillingen ble vedtatt med 53 stemmer for og 49 mot.',
  },
];

void (async () => {
  for (const row of cases) {
    const sak = loadSak(row.sakId);
    const voteringer = loadVoteringer(row.sakId);
    const result = await verifyPostUpdateEventReference({
      reference: {
        provider: 'stortinget',
        kind: 'votering',
        sak_id: row.sakId,
        votering_id: row.voteringId,
      },
      post: { ...postBase, relatedSakIds: row.relatedSakIds, relatedHoringIds: [] },
      sourceCorpus: `sak ${row.sakId} votering ${row.voteringId}`,
      sourceUrls: [],
      bodyMarkdown: row.bodyMarkdown,
      deps: {
        fetchVoteringer: async () => ({ ok: true, data: voteringer }),
        fetchSak: async () => sak,
      },
    });
    assert.equal(result.ok, true, `forventet ok for sak ${row.sakId}: ${!result.ok ? result.reason : ''}`);
  }

  const poisonedAmount = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200447',
      votering_id: '28991',
    },
    post: { ...postBase, relatedSakIds: ['200447'], relatedHoringIds: [] },
    sourceCorpus:
      'Prop. 1 S ga 999999 kroner (2026-2027) sak 200447 votering 28991 21 192 972 000',
    sourceUrls: [],
    bodyMarkdown:
      'Prop. 1 S (2026–2027): Rammeområde 1 ble vedtatt med netto utgiftsramme på 21 192 972 000 kroner og Prop. 1 S ga 999999 kroner (2026-2027). 53 stemmer for og 49 mot.',
    deps: {
      fetchVoteringer: async () => ({ ok: true, data: loadVoteringer('200447') }),
      fetchSak: async () => loadSak('200447'),
    },
  });
  assert.equal(poisonedAmount.ok, false);

  const rearranged = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200447',
      votering_id: '28991',
    },
    post: { ...postBase, relatedSakIds: ['200447'], relatedHoringIds: [] },
    sourceCorpus: 'sak 200447 votering 28991',
    sourceUrls: [],
    bodyMarkdown:
      'Prop. 1 S (2026–2027): Rammeområde 1 med netto utgiftsramme på 957 630 102 000 kroner. 53 stemmer for og 49 mot.',
    deps: {
      fetchVoteringer: async () => ({ ok: true, data: loadVoteringer('200447') }),
      fetchSak: async () => loadSak('200447'),
    },
  });
  assert.equal(rearranged.ok, false);

  const sakMismatch = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: '200447',
      votering_id: '28991',
    },
    post: { ...postBase, relatedSakIds: ['200447'], relatedHoringIds: [] },
    sourceCorpus: 'sak 200447 votering 28991',
    sourceUrls: [],
    bodyMarkdown: cases[3].bodyMarkdown,
    deps: {
      fetchVoteringer: async () => ({ ok: true, data: loadVoteringer('200447') }),
      fetchSak: async () => ({ ...loadSak('200356'), id: 200356 }),
    },
  });
  assert.equal(sakMismatch.ok, false);

  console.log('post-update-real-templates.test.ts: ok');
})();