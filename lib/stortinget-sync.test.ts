import assert from 'node:assert/strict';
import { buildListSyncStatusFields } from './sak-status';

type ExistingIssueRow = {
  id: string;
  first_seen_at: string | null;
  ferdigbehandlet: boolean | null;
  title: string | null;
  summary: string | null;
  status: string | null;
  category: string | null;
  sak_kind: string | null;
  henvisning: string | null;
  dokumentgruppe: number | null;
  last_updated_at: string | null;
};

type IssueListRow = {
  id: string;
  title: string;
  summary: string | null;
  status: string;
  category: string | null;
  sak_kind: string | null;
  henvisning: string | null;
  dokumentgruppe: number | null;
  last_synced_at: string;
  last_updated_at: string;
  ferdigbehandlet: boolean | null;
  first_seen_at: string;
};

function listRowNeedsUpsert(existing: ExistingIssueRow | undefined, next: IssueListRow): boolean {
  if (!existing) return true;
  if (!existing.first_seen_at) return true;

  return (
    existing.title !== next.title ||
    existing.summary !== next.summary ||
    existing.status !== next.status ||
    existing.category !== next.category ||
    existing.sak_kind !== next.sak_kind ||
    existing.henvisning !== next.henvisning ||
    existing.dokumentgruppe !== next.dokumentgruppe ||
    existing.last_updated_at !== next.last_updated_at ||
    existing.ferdigbehandlet !== next.ferdigbehandlet
  );
}

const existing: ExistingIssueRow = {
  id: '900001',
  first_seen_at: '2026-10-01T12:00:00.000Z',
  ferdigbehandlet: false,
  title: 'Gammel tittel',
  summary: 'Gammel',
  status: 'pending',
  category: null,
  sak_kind: null,
  henvisning: null,
  dokumentgruppe: null,
  last_updated_at: '2026-10-15T00:00:00.000Z',
};

const { status, ferdigbehandlet } = buildListSyncStatusFields({
  existingFerdigbehandlet: existing.ferdigbehandlet,
  existingStatus: existing.status,
  fallbackStatus: 'pending',
  numericStatus: 1,
});

const next: IssueListRow = {
  id: existing.id,
  title: existing.title!,
  summary: existing.summary,
  status,
  category: null,
  sak_kind: null,
  henvisning: null,
  dokumentgruppe: null,
  last_synced_at: '2026-12-01T08:00:00.000Z',
  last_updated_at: '2026-11-29T14:30:00.000Z',
  ferdigbehandlet,
  first_seen_at: existing.first_seen_at!,
};

assert.equal(status, 'closed');
assert.equal(ferdigbehandlet, true);
assert.equal(listRowNeedsUpsert(existing, next), true);

const unchangedPayload: IssueListRow = {
  ...next,
  status: existing.status!,
  ferdigbehandlet: existing.ferdigbehandlet,
  last_updated_at: existing.last_updated_at!,
  title: existing.title!,
  summary: existing.summary,
};
assert.equal(listRowNeedsUpsert(existing, unchangedPayload), false);

console.log('stortinget-sync.test.ts: ok');