import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildOfficialEditorialCandidates, type LinkedBlogCoverage, type OfficialEditorialCandidate } from '@/lib/admin/editorial-insight/official-candidates';
import { toOfficialOpportunities } from './official-opportunities';

const empty: LinkedBlogCoverage = { recentPublished: 0, olderPublished: 0, pending: 0, expired: 0, rejected: 0, unknown: 0 };
const candidate = (id: string, coverage: LinkedBlogCoverage | null): OfficialEditorialCandidate => ({
  kind: 'case', id, title: 'Offisiell kandidat', date: '2026-12-31T00:00:00Z', sourceState: 'pending', coverage,
});
const candidates = [
  candidate('1', { ...empty, recentPublished: 1 }),
  candidate('2', { ...empty, pending: 1 }),
  candidate('3', null),
  candidate('4', { ...empty, rejected: 1, expired: 1 }),
  candidate('5', { ...empty, expired: 1 }),
  candidate('6', { ...empty, olderPublished: 1 }),
  candidate('7', empty),
  { ...candidate('8', empty), kind: 'hearing' as const, sourceState: 'active' as const },
  candidate('9', { ...empty, unknown: 1 }),
];
const available = { candidates, casesAvailable: true, hearingsAvailable: true, coverageAvailable: true };
const result = toOfficialOpportunities(available);
assert.equal(result.ok, true);
if (!result.ok) throw new Error('expected successful snapshot');
assert.equal(result.autoGenerate, false);
assert.deepEqual(result.candidates.map(c => c.nextAction), [
  'already_recently_covered', 'review_existing', 'verify_coverage', 'hold_rejected',
  'recover_existing', 'assess_update', 'investigate_source', 'investigate_source', 'verify_coverage',
]);
assert.equal(result.candidates[7]?.sourceDateKind, 'registered_deadline');
assert.match(result.candidates[7]?.officialUrl ?? '', /^https:\/\/www\.stortinget\.no\/no\/Hva-skjer-pa-Stortinget\/Horing\/horing\/\?h=8$/);
assert.equal(result.candidates[0]?.sourceDateKind, 'last_updated');
assert.equal(result.candidates[0]?.sourceState, 'pending');
for (const key of ['casesAvailable', 'hearingsAvailable', 'coverageAvailable'] as const) {
  const failure = toOfficialOpportunities({ ...available, [key]: false });
  assert.equal(failure.ok, false);
  assert.ok(!('candidates' in failure));
}

const rows = buildOfficialEditorialCandidates({
  now: new Date('2027-01-01T00:00:00Z'), posts: [],
  cases: [{ id: '12', title: 'Forslag', status: 'pending', sak_kind: 'lovforslag', last_updated_at: '2026-12-28T00:00:00Z' },
    { id: '13', title: 'Avgjort', status: 'closed', sak_kind: 'lovforslag', last_updated_at: '2026-12-29T00:00:00Z' }],
  hearings: [{ id: '14', tittel: 'Høring', horing_status: 'Aktiv', innspillsfrist: '2027-01-02T00:00:00Z', last_synced_at: '2026-12-31T00:00:00Z' }],
});
assert.equal(rows.find(c => c.id === '12')?.sourceState, 'pending');
assert.equal(rows.find(c => c.id === '13')?.sourceState, 'closed');
assert.equal(rows.find(c => c.id === '14')?.sourceState, 'active');

const source = readFileSync(join(process.cwd(), 'app/api/ops/blog/official-opportunities/route.ts'), 'utf8');
assert.ok(source.indexOf('verifyOpsSecret(request)') < source.indexOf('await loadOfficialEditorialCandidates()'));
assert.match(source, /private, no-store/);
assert.doesNotMatch(source, /export async function GET|createBlogDraft|\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
console.log('official-opportunities.test.ts: ok');
