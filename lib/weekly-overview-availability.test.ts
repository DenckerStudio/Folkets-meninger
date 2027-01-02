import assert from 'node:assert/strict';
import { buildWeeklyOverview, type WeeklyOverviewSourceAvailability } from './weekly-overview';
import { getSporsmalListe } from './stortinget';
import { STORTINGET_ACTIVE_SESSION_ID } from './stortinget-config';
import { fetchStortingetHoringerLive } from './stortinget-horinger';

const fixedNow = new Date('2027-01-02T12:00:00.000Z');
const originalFetch = globalThis.fetch;
const originalEnv = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
};
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9999';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-not-a-real-service-key';
delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const sources: Array<keyof WeeklyOverviewSourceAvailability> = ['votingSoon','votedRecently','openHearings','newSummaries','skriftligeSporsmal'];
let fail: keyof WeeklyOverviewSourceAvailability | 'all' | null = null;
let malformedDb: keyof WeeklyOverviewSourceAvailability | null = null;
let soonReply: unknown = [];
let questionReply: unknown = { sporsmal_liste: [] };
let hearingReply: unknown = { horinger_liste: [] };
const response = (source: keyof WeeklyOverviewSourceAvailability, body: unknown) =>
  fail === source || fail === 'all' ? Response.json({ message: 'synthetic failure' }, { status: source === 'openHearings' || source === 'skriftligeSporsmal' ? 503 : 400 }) : Response.json(body);
globalThis.fetch = async (input) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.origin === 'http://127.0.0.1:9999') {
    if (url.pathname.endsWith('/stortinget_issues')) {
      const finished = url.searchParams.get('ferdigbehandlet');
      if (finished === 'eq.false') return response('votingSoon', malformedDb === 'votingSoon' ? null : soonReply);
      if (finished === 'eq.true') return response('votedRecently', malformedDb === 'votedRecently' ? null : []);
    }
    if (url.pathname.endsWith('/issue_ai_summaries')) return response('newSummaries', malformedDb === 'newSummaries' ? null : []);
  }
  if (url.hostname === 'data.stortinget.no') {
    if (url.pathname.endsWith('/horinger')) return response('openHearings', hearingReply);
    if (url.pathname.endsWith('/skriftligesporsmal')) return response('skriftligeSporsmal', questionReply);
  }
  throw new Error('Unexpected synthetic URL');
};

void (async () => {
  const load = () => buildWeeklyOverview({ now: fixedNow, requireVerifiedSources: true });
  const empty = await load();
  assert.deepEqual(empty.sourceAvailability, Object.fromEntries(sources.map(key => [key, true])));
  assert.equal(empty.skriftligeSporsmal.count, 0);
  assert.equal(empty.skriftligeSporsmal.sessionId, STORTINGET_ACTIVE_SESSION_ID);
  assert.equal(empty.skriftligeSporsmal.label, 'Ingen nye skriftlige spørsmål i perioden');
  for (const key of sources) {
    fail = key;
    const partial = await load();
    for (const tested of sources) assert.equal(partial.sourceAvailability[tested], tested !== key, `${key} -> ${tested}`);
    if (key === 'skriftligeSporsmal') assert.match(partial.skriftligeSporsmal.label, /ikke tilgjengelig/);
  }
  fail = null;
  soonReply = [
    { id: 'synthetic-1', title: 'Syntetisk sak A', voting_closes_at: new Date(fixedNow.getTime() + 86_400_000).toISOString(), ferdigbehandlet: false },
    { id: 'synthetic-2', title: 'Syntetisk sak B', voting_closes_at: new Date(fixedNow.getTime() + 2 * 86_400_000).toISOString(), ferdigbehandlet: false },
  ];
  const soon = await load();
  assert.deepEqual(soon.votingSoon.map(item => item.daysLeftLabel), [
    'Planlagt stortingsvotering om 1 dag', 'Planlagt stortingsvotering om 2 dager',
  ]);
  soonReply = [];
  for (const key of ['votingSoon', 'votedRecently', 'newSummaries'] as const) {
    malformedDb = key;
    const partial = await load();
    assert.equal(partial.sourceAvailability[key], false, 'malformed DB reply is not a successful empty array');
  }
  malformedDb = null;
  questionReply = { unexpected: [] };
  assert.equal((await load()).sourceAvailability.skriftligeSporsmal, false);
  assert.deepEqual(await getSporsmalListe({ type:'skriftligesporsmal' }), [], 'legacy caller remains unchanged');
  questionReply = { sporsmal_liste: [{ sendt_dato: 'invalid' }] };
  assert.equal((await load()).sourceAvailability.skriftligeSporsmal, false);
  questionReply = { sporsmal_liste: [{ sendt_dato: `/Date(${fixedNow.getTime() - 1000}+0000)/` }] };
  const one = await load();
  assert.equal(one.sourceAvailability.skriftligeSporsmal, true);
  assert.equal(one.skriftligeSporsmal.count, 1);
  hearingReply = { unexpected: [] };
  assert.equal((await load()).sourceAvailability.openHearings, false);
  assert.deepEqual(await fetchStortingetHoringerLive(), [], 'legacy caller remains unchanged');
  hearingReply = { horinger_liste: [null] };
  assert.equal((await load()).sourceAvailability.openHearings, false);
  hearingReply = { horinger_liste: [] };
  fail = 'all';
  await assert.rejects(load(), /alle datakilder utilgjengelige/);
  console.log('weekly-overview-availability.test.ts: ok');
})().finally(() => {
  globalThis.fetch = originalFetch;
  for (const [name, value] of Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: originalEnv.url,
    SUPABASE_SERVICE_ROLE_KEY: originalEnv.key,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: originalEnv.anon,
  })) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
