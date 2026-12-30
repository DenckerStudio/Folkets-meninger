import assert from 'node:assert/strict';
import { stortingetRowToSourceDocument } from '@/lib/admin/hurtigspor/parsers/stortinget-feed';

const detected = '2026-12-30T10:00:00.000Z';

const rettsgebyr = stortingetRowToSourceDocument(
  {
    sakId: '200518',
    title: 'Lov om endring i rettsgebyrloven',
    resultText: 'Loven i sin helhet vedtatt.',
    decidedAtIso: detected,
    sourceUrl: 'https://data.stortinget.no/eksport/sak?sakid=200518',
    bodyText: 'Lov om endring i rettsgebyrloven\n\nLoven i sin helhet vedtatt.',
  },
  detected,
);
assert.ok(rettsgebyr);
assert.equal(rettsgebyr?.eventKind, 'lov_vedtatt');

const folketrygd = stortingetRowToSourceDocument(
  {
    sakId: '200504',
    title: 'Lov om endring i folketrygdloven',
    resultText: 'Enstemmig vedtatt.',
    decidedAtIso: detected,
    sourceUrl: 'https://data.stortinget.no/eksport/sak?sakid=200504',
    bodyText: 'Lov om endring i folketrygdloven\n\nEnstemmig vedtatt.',
  },
  detected,
);
assert.ok(folketrygd);
assert.equal(folketrygd?.eventKind, 'ferdig_votering');

console.log('lib/admin/hurtigspor/poll-stortinget-api.test.ts: ok');