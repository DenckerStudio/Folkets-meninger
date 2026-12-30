import assert from 'node:assert/strict';
import { stortingetRowToSourceDocument } from '@/lib/admin/hurtigspor/parsers/stortinget-feed';
import { voteringDecided } from '@/lib/admin/hurtigspor/poll-stortinget-api';
import type { SakVotering } from '@/lib/alignment/types';

const detected = '2026-12-30T10:00:00.000Z';
const publicUrl = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200518';

const rettsgebyr = stortingetRowToSourceDocument(
  {
    sakId: '200518',
    title: 'Lov om endring i rettsgebyrloven',
    resultText: 'Loven i sin helhet vedtatt.',
    decidedAtIso: detected,
    sourceUrl: publicUrl,
    bodyText: 'Lov om endring i rettsgebyrloven\n\nLoven i sin helhet vedtatt.',
  },
  detected,
);
assert.ok(rettsgebyr);
assert.equal(rettsgebyr?.eventKind, 'lov_vedtatt');
assert.match(rettsgebyr?.sourceUrl ?? '', /^https:\/\/www\.stortinget\.no\//);

const unanimous: SakVotering = {
  votering_id: 1,
  votering_tema: 'Enstemmig vedtatt',
  vedtatt: true,
  antall_for: -1,
  antall_mot: -1,
};
assert.equal(voteringDecided(unanimous), true);

const splitVote: SakVotering = {
  votering_id: 2,
  votering_tema: 'Lovens overskrift og loven i sin helhet',
  vedtatt: true,
  antall_for: 85,
  antall_mot: 12,
};
assert.equal(voteringDecided(splitVote), true);

console.log('lib/admin/hurtigspor/poll-stortinget-api.test.ts: ok');