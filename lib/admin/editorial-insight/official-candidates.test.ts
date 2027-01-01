import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildOfficialEditorialCandidates, type LinkedBlogCoverageRow } from './official-candidates';

const now = new Date('2027-01-01T12:00:00Z');
const date = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();
const caseRow = (id: string, days = -1) => ({
  id, title: `Sak ${id}`, sak_kind: 'lovsak', status: 'pending', last_updated_at: date(days),
});
const hearingRow = (id: string, deadlineDays = 1, syncDays = -1) => ({
  id, tittel: `Høring ${id}`, horing_status: 'Aktiv', innspillsfrist: date(deadlineDays), last_synced_at: date(syncDays),
});
const draftRow = (id: string, entity: string, reviewState = 'ny', expiredAt: string | null = null): LinkedBlogCoverageRow => ({
  id, _status: 'draft', review: { state: reviewState }, expiredAt, relatedSakIds: [{ id: `slug::${entity}` }], relatedHoringIds: [],
});
const publishedRow = (id: string, entity: string, days: number): LinkedBlogCoverageRow => ({
  id, _status: 'published', publishedAt: date(days), relatedSakIds: [{ id: entity }], relatedHoringIds: [],
});

const cases = [
  caseRow('11'), caseRow('12'), caseRow('13'), caseRow('14'), caseRow('15'), caseRow('16'), caseRow('17'),
  caseRow('11'), // deduplication
  caseRow('1', -31), caseRow('2', 1), caseRow('research-topic:foo'),
  { ...caseRow('3'), status: 'draft' },
  { ...caseRow('4'), title: '' },
  { ...caseRow('5'), sak_kind: null },
];
const hearings = [
  hearingRow('11'), hearingRow('21', 2), hearingRow('22', 0), hearingRow('23', 15), hearingRow('24', 1, -4),
  hearingRow('25', 1, 1),
  { ...hearingRow('26'), horing_status: 'Avholdt' },
  { ...hearingRow('27'), horing_status: null },
  { ...hearingRow('28'), innspillsfrist: null },
  { ...hearingRow('29'), tittel: 'Høring uten tittel' },
];
const posts = [
  publishedRow('p1', '11', -10),
  draftRow('d1', '12'),
  draftRow('d2', '13', 'til_vurdering', date(-3)),
  draftRow('d3', '14', 'avvist', date(-4)),
  publishedRow('p2', '15', -61),
  { ...draftRow('d4', '16'), expiredAt: undefined },
  { ...publishedRow('p3', '17', 1), relatedSakIds: [{ id: '17' }, { id: 'slug::17' }] },
];
const result = buildOfficialEditorialCandidates({ cases, hearings, posts, now });
const current = result.find(x => x.kind === 'case' && x.id === '11');
const expired = result.find(x => x.kind === 'case' && x.id === '13');
assert.equal(result.length, 9);
assert.equal(current?.coverage?.recentPublished, 1);
assert.equal(result.find(x => x.kind === 'case' && x.id === '12')?.coverage?.pending, 1);
assert.equal(expired?.coverage?.expired, 1);
assert.equal(expired?.coverage?.pending, 0);
assert.equal(result.find(x => x.kind === 'case' && x.id === '14')?.coverage?.rejected, 1);
assert.equal(result.find(x => x.kind === 'case' && x.id === '15')?.coverage?.olderPublished, 1);
assert.equal(result.find(x => x.kind === 'case' && x.id === '16')?.coverage?.unknown, 1);
assert.equal(result.find(x => x.kind === 'case' && x.id === '17')?.coverage?.unknown, 1);
// Numeric IDs are namespaced; a case article does not falsely cover a hearing with the same ID.
assert.equal(result[0]?.kind, 'hearing');
assert.equal(result[0]?.id, '11');
assert.equal(result[0]?.coverage?.recentPublished, 0);
assert.equal(result[1]?.id, '21');
assert.ok(result.indexOf(expired!) < result.indexOf(current!));
assert.ok(result.every(x => !('sourceEvent' in x)));
const unavailable = buildOfficialEditorialCandidates({ cases, hearings, posts: null, now });
assert.ok(unavailable.every(x => x.coverage === null));

// The actual admin page gates access before rendering the read-only server section.
const page = readFileSync(join(process.cwd(), 'apps/admin/app/dashboard/admin/innsikt/page.tsx'), 'utf8');
assert.ok(page.indexOf('await requireAdminPage(') < page.indexOf('<OfficialCandidatesSection'));
const loader = readFileSync(join(process.cwd(), 'lib/admin/editorial-insight/load-official-candidates.ts'), 'utf8');
assert.match(loader, /import 'server-only'/);
assert.match(loader, /\.from\('stortinget_issues'\)/);
assert.match(loader, /\.from\('stortinget_hearings'\)/);
assert.doesNotMatch(loader, /getServiceSupabase|\.insert\(|\.update\(|\.delete\(|\.upsert\(|generateWithAnswerLlm|createBlogDraft/);
const candidateSection = readFileSync(join(process.cwd(), 'components/admin/editorial-insight/official-candidates-section.tsx'), 'utf8');
assert.match(candidateSection, /item.kind === 'case'/);
assert.match(candidateSection, /item.kind === 'hearing'/);
assert.match(candidateSection, /<QuietDisclosure[\s\S]*<CandidateList candidates=\{remaining\}/);
console.log('official-candidates.test.ts: ok');
