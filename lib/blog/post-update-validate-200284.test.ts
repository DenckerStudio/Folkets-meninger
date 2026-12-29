import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SakVotering } from '@/lib/alignment/types';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { verifyPostUpdateEventReference } from '@/lib/blog/post-update-event-verify';
import { validateBlogPostUpdateForAutoPublish } from '@/lib/blog/post-update-validate';
import { isoCalendarDateInOsloFromInstant } from '@/lib/blog/post-update-date';
import { sakVoteringTimeMs } from '@/lib/stortinget-voteringer';

const fixtureDir = join(process.cwd(), 'lib/blog/fixtures/post-updates');
const sakId = '200284';
const voteringId = '28732';
const sak = JSON.parse(
  readFileSync(join(fixtureDir, `sak-${sakId}.json`), 'utf8'),
) as StortingetSakDetail;
const voteringer = (
  JSON.parse(readFileSync(join(fixtureDir, `voteringer-${sakId}.json`), 'utf8')) as {
    sak_votering_liste: SakVotering[];
  }
).sak_votering_liste;

const bodyMarkdown =
  'Stortinget behandlet saken 1. desember 2026 (Dokument 8:278 S (2025-2026), Innst. 75 S (2026-2027)). Stortinget har behandlet et representantforslag fra Fremskrittspartiet om hastetiltak for å sette politiet bedre i stand til å trygge samfunnet i en usikker tid. Stortinget vedtok å be regjeringen utrede mulige incentivordninger for å beholde politiutdannede og politijurister i etaten. Forslag nr. 3 fra Høyre og Senterpartiet ble vedtatt med 57 stemmer for og 41 mot. Forslag nr. 4 fra Miljøpartiet De Grønne fikk 11 stemmer for og 88 mot og ble ikke vedtatt. Forslag nr. 1 og 2 fra Fremskrittspartiet fikk 29 stemmer for og 71 mot og ble ikke vedtatt.';

void (async () => {
  const row = voteringer.find((v) => String(v.votering_id) === voteringId);
  assert.ok(row);
  const eventMs = sakVoteringTimeMs(row!);
  const eventIso = eventMs ? new Date(eventMs).toISOString() : null;
  const eventDateOslo = isoCalendarDateInOsloFromInstant(eventIso);

  const verified = await verifyPostUpdateEventReference({
    reference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: sakId,
      votering_id: voteringId,
    },
    post: {
      slug: 'test',
      sourceEvent: 'research_topic:x',
      relatedSakIds: [sakId],
      relatedHoringIds: [],
      postSourceUrls: [],
    },
    sourceCorpus: `${sak.henvisning ?? ''} sak ${sakId} votering ${voteringId} 1. desember 2026 ${eventDateOslo} ${sak.kortvedtak ?? ''} https://www.stortinget.no/`,
    sourceUrls: ['https://www.stortinget.no/'],
    bodyMarkdown,
    deps: {
      fetchVoteringer: async () => ({ ok: true, data: voteringer }),
      fetchSak: async () => sak,
    },
  });
  assert.equal(verified.ok, true);
  if (!verified.ok) return;

  assert.match(
    verified.evidence.authoritativeCorpus ?? '',
    /Miljøpartiet De Grønne/i,
  );

  const publish = validateBlogPostUpdateForAutoPublish({
    bodyMarkdown,
    updateDate: eventDateOslo!,
    postPublishedAt: '2026-10-01T08:00:00.000Z',
    sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/' }],
    sourceCorpus: `${sak.henvisning ?? ''} sak ${sakId} ${eventDateOslo} 1. desember 2026 ${sak.kortvedtak ?? ''} https://www.stortinget.no/`,
    eventReference: {
      provider: 'stortinget',
      kind: 'votering',
      sak_id: sakId,
      votering_id: voteringId,
    },
    eventVerifyEvidence: verified.evidence,
    eventOccurredAt: verified.evidence.eventOccurredAt ?? null,
    voteVerification: { position: 'for', alternativeProposalChecked: false },
    missingCounterpart: null,
    bothSidesCovered: true,
  });
  assert.equal(publish.ok, true, !publish.ok ? publish.reasons.join('; ') : '');

  console.log('post-update-validate-200284.test.ts: ok');
})();